import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { calculateSellerOrderSplit } from "@/lib/payments/ledger";
import { getPaymentProviderAdapter } from "@/lib/payments/providers";
import { logAuditEvent } from "@/lib/security/audit";
import type { OrderStatus, PaymentProviderName } from "@/types/database";

export interface CheckoutLineCandidate {
  cartItemId: string;
  productId: string;
  variantId: string | null;
  quantity: number;
}

export interface CreateOrderResult {
  orderId: string;
  orderNumber: string;
  totalCentavos: number;
  checkoutUrl: string | null;
  paymentMessage: string;
  provider: PaymentProviderName;
}

function generateOrderNumber(prefix: string): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${datePart}-${randPart}`;
}

/**
 * Server-authoritative multi-vendor checkout creation.
 * Re-reads every product price, variant price, shipping fee, inventory stock,
 * and commission rate directly from PostgreSQL—never trusting client totals.
 */
export async function createMultiVendorCheckoutOrder(params: {
  customerId: string;
  customerEmail: string;
  shippingAddressId?: string | null;
  idempotencyKey: string;
  appOrigin: string;
}): Promise<CreateOrderResult> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    throw new Error("Supabase service credentials are not configured.");
  }

  // Idempotency guard: avoid duplicate order/payment creation on double submits
  const { data: existingPayment } = await admin
    .from("payments")
    .select("order_id, provider, provider_checkout_url, amount_centavos")
    .eq("idempotency_key", params.idempotencyKey)
    .eq("customer_id", params.customerId)
    .maybeSingle();

  if (existingPayment) {
    const { data: existingOrder } = await admin
      .from("orders")
      .select("id, order_number, total_centavos")
      .eq("id", existingPayment.order_id)
      .single();

    return {
      orderId: existingPayment.order_id,
      orderNumber: existingOrder?.order_number ?? existingPayment.order_id,
      totalCentavos: existingPayment.amount_centavos,
      checkoutUrl: existingPayment.provider_checkout_url,
      paymentMessage: "Existing checkout session retrieved via idempotency key.",
      provider: existingPayment.provider as PaymentProviderName,
    };
  }

  const { data: cart } = await admin
    .from("carts")
    .select("id")
    .eq("user_id", params.customerId)
    .maybeSingle();

  if (!cart) {
    throw new Error("Shopping cart not found.");
  }

  const { data: cartItems } = await admin
    .from("cart_items")
    .select("id, product_id, variant_id, quantity")
    .eq("cart_id", cart.id);

  if (!cartItems || cartItems.length === 0) {
    throw new Error("Your shopping cart is empty.");
  }

  const productIds = [...new Set(cartItems.map((i) => i.product_id))];
  const { data: products } = await admin
    .from("products")
    .select(
      `
      id, seller_id, title, product_type, status, price_centavos, currency,
      seller:seller_profiles!inner(id, user_id, studio_name, status, verification_status, commission_override_bps),
      inventory:product_inventory(id, variant_id, stock_quantity, reserved_quantity, shipping_fee_centavos, requires_shipping)
      `,
    )
    .in("id", productIds);

  const productMap = new Map(
    (products ?? []).map((p) => [p.id as string, p]),
  );

  // Fetch global commission setting
  const { data: commissionRow } = await admin
    .from("commission_settings")
    .select("default_commission_bps")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const defaultCommissionBps = Number(commissionRow?.default_commission_bps ?? 1000);

  let requiresShippingAddress = false;
  interface VerifiedLine {
    productId: string;
    variantId: string | null;
    sellerId: string;
    commissionBps: number;
    title: string;
    productType: "digital" | "physical" | "hybrid";
    unitPriceCentavos: number;
    quantity: number;
    lineSubtotalCentavos: number;
    shippingCentavos: number;
    inventoryId: string | null;
  }

  const verifiedLines: VerifiedLine[] = [];

  for (const item of cartItems) {
    const product = productMap.get(item.product_id);
    if (!product) {
      throw new Error("A product in your cart is no longer available.");
    }
    const sellerObj = Array.isArray(product.seller)
      ? product.seller[0]
      : product.seller;

    if (
      product.status !== "published" ||
      !sellerObj ||
      sellerObj.status !== "active"
    ) {
      throw new Error(`Product "${product.title}" is not currently available.`);
    }

    if (sellerObj.user_id === params.customerId) {
      throw new Error(
        `You cannot purchase your own product ("${product.title}").`,
      );
    }

    let unitPriceCentavos = Number(product.price_centavos);
    if (item.variant_id) {
      const { data: variant } = await admin
        .from("product_variants")
        .select("id, price_centavos, is_active")
        .eq("id", item.variant_id)
        .eq("product_id", product.id)
        .maybeSingle();

      if (!variant || !variant.is_active) {
        throw new Error(`Selected variant for "${product.title}" is unavailable.`);
      }
      unitPriceCentavos = Number(variant.price_centavos);
    }

    const invList = (product.inventory ?? []) as Array<{
      id: string;
      variant_id: string | null;
      stock_quantity: number;
      reserved_quantity: number;
      shipping_fee_centavos: number;
      requires_shipping: boolean;
    }>;
    const inv =
      invList.find((x) => x.variant_id === (item.variant_id ?? null)) ??
      invList[0] ??
      null;

    const isPhysicalOrHybrid =
      product.product_type === "physical" || product.product_type === "hybrid";

    if (isPhysicalOrHybrid || inv?.requires_shipping) {
      requiresShippingAddress = true;
      if (!inv || inv.stock_quantity - inv.reserved_quantity < item.quantity) {
        throw new Error(
          `Insufficient stock available for "${product.title}".`,
        );
      }
    }

    const lineShipping =
      isPhysicalOrHybrid || inv?.requires_shipping
        ? Number(inv?.shipping_fee_centavos ?? 0) * item.quantity
        : 0;

    verifiedLines.push({
      productId: product.id,
      variantId: item.variant_id ?? null,
      sellerId: sellerObj.id,
      commissionBps: Number(
        sellerObj.commission_override_bps ?? defaultCommissionBps,
      ),
      title: product.title,
      productType: product.product_type,
      unitPriceCentavos,
      quantity: item.quantity,
      lineSubtotalCentavos: unitPriceCentavos * item.quantity,
      shippingCentavos: lineShipping,
      inventoryId: inv?.id ?? null,
    });
  }

  let shippingSnapshot: Record<string, unknown> | null = null;
  if (requiresShippingAddress) {
    if (!params.shippingAddressId) {
      throw new Error(
        "A valid shipping address is required for physical educational items.",
      );
    }
    const { data: address } = await admin
      .from("shipping_addresses")
      .select("*")
      .eq("id", params.shippingAddressId)
      .eq("user_id", params.customerId)
      .maybeSingle();

    if (!address) {
      throw new Error("Shipping address not found.");
    }
    shippingSnapshot = address as Record<string, unknown>;
  }

  // Group into seller suborders
  const sellerGroups = new Map<string, VerifiedLine[]>();
  for (const line of verifiedLines) {
    const existing = sellerGroups.get(line.sellerId) ?? [];
    existing.push(line);
    sellerGroups.set(line.sellerId, existing);
  }

  const orderSubtotal = verifiedLines.reduce(
    (sum, l) => sum + l.lineSubtotalCentavos,
    0,
  );
  const orderShipping = verifiedLines.reduce(
    (sum, l) => sum + l.shippingCentavos,
    0,
  );
  const orderTotal = orderSubtotal + orderShipping;

  const adapter = getPaymentProviderAdapter();
  const orderNumber = generateOrderNumber("ORD");

  const { data: createdOrder, error: orderError } = await admin
    .from("orders")
    .insert({
      order_number: orderNumber,
      customer_id: params.customerId,
      status: "pending_payment" as OrderStatus,
      subtotal_centavos: orderSubtotal,
      shipping_centavos: orderShipping,
      platform_fee_centavos: 0,
      discount_centavos: 0,
      total_centavos: orderTotal,
      currency: "PHP",
      shipping_address_snapshot: shippingSnapshot,
      payment_provider: adapter.name,
      payment_status: "pending",
    })
    .select("*")
    .single();

  if (orderError || !createdOrder) {
    throw new Error(orderError?.message ?? "Failed to create order.");
  }

  // Create seller suborders & items
  for (const [sellerId, lines] of sellerGroups.entries()) {
    const sellerSubtotal = lines.reduce(
      (sum, l) => sum + l.lineSubtotalCentavos,
      0,
    );
    const sellerShipping = lines.reduce((sum, l) => sum + l.shippingCentavos, 0);
    const split = calculateSellerOrderSplit({
      subtotalCentavos: sellerSubtotal,
      shippingCentavos: sellerShipping,
      commissionBps: lines[0].commissionBps,
    });

    const { data: suborder, error: subErr } = await admin
      .from("seller_orders")
      .insert({
        order_id: createdOrder.id,
        seller_id: sellerId,
        suborder_number: generateOrderNumber("SUB"),
        status: "pending_payment",
        subtotal_centavos: split.subtotalCentavos,
        shipping_centavos: split.shippingCentavos,
        commission_bps: split.commissionBps,
        commission_centavos: split.commissionCentavos,
        seller_net_centavos: split.sellerNetCentavos,
      })
      .select("*")
      .single();

    if (subErr || !suborder) {
      throw new Error(subErr?.message ?? "Failed to create seller suborder.");
    }

    for (const line of lines) {
      await admin.from("order_items").insert({
        order_id: createdOrder.id,
        seller_order_id: suborder.id,
        product_id: line.productId,
        variant_id: line.variantId,
        seller_id: sellerId,
        product_title_snapshot: line.title,
        product_type_snapshot: line.productType,
        unit_price_centavos: line.unitPriceCentavos,
        quantity: line.quantity,
        line_total_centavos: line.lineSubtotalCentavos,
        digital_entitlement_active: false,
      });

      if (
        (line.productType === "physical" || line.productType === "hybrid") &&
        line.inventoryId
      ) {
        const { data: invRow } = await admin
          .from("product_inventory")
          .select("reserved_quantity")
          .eq("id", line.inventoryId)
          .single();

        await admin
          .from("product_inventory")
          .update({
            reserved_quantity:
              Number(invRow?.reserved_quantity ?? 0) + line.quantity,
          })
          .eq("id", line.inventoryId);

        await admin.from("inventory_transactions").insert({
          inventory_id: line.inventoryId,
          product_id: line.productId,
          delta: -line.quantity,
          reason: "reserve",
          reference_type: "order",
          reference_id: createdOrder.id,
          actor_id: params.customerId,
        });
      }
    }
  }

  const checkoutSession = await adapter.createCheckoutSession({
    orderId: createdOrder.id,
    orderNumber: createdOrder.order_number,
    amountCentavos: orderTotal,
    currency: "PHP",
    customerEmail: params.customerEmail,
    idempotencyKey: params.idempotencyKey,
    successUrl: `${params.appOrigin}/orders/${createdOrder.id}?payment=returned`,
    cancelUrl: `${params.appOrigin}/orders/${createdOrder.id}?payment=cancelled`,
    description: `Order ${createdOrder.order_number}`,
  });

  await admin.from("payments").insert({
    order_id: createdOrder.id,
    customer_id: params.customerId,
    provider: adapter.name,
    provider_payment_id: checkoutSession.providerPaymentId,
    provider_checkout_url: checkoutSession.checkoutUrl,
    idempotency_key: params.idempotencyKey,
    amount_centavos: orderTotal,
    currency: "PHP",
    status: "pending",
    metadata: {
      configured: checkoutSession.configured,
      note: checkoutSession.message,
    },
  });

  // Clear cart only after order and payment intent persist
  await admin.from("cart_items").delete().eq("cart_id", cart.id);

  await logAuditEvent({
    actorId: params.customerId,
    actorRole: "customer",
    action: "order_created",
    resourceType: "orders",
    resourceId: createdOrder.id,
    details: {
      order_number: createdOrder.order_number,
      total_centavos: orderTotal,
      seller_count: sellerGroups.size,
      provider: adapter.name,
    },
  });

  return {
    orderId: createdOrder.id,
    orderNumber: createdOrder.order_number,
    totalCentavos: orderTotal,
    checkoutUrl: checkoutSession.checkoutUrl,
    paymentMessage: checkoutSession.message,
    provider: adapter.name,
  };
}

/**
 * Processes verified payment confirmation webhooks idempotently, unlocks digital
 * entitlements, deducts inventory, and posts immutable financial ledger entries.
 */
export async function applyVerifiedPaymentOutcome(params: {
  provider: PaymentProviderName;
  eventId: string;
  eventType: string;
  payloadHash: string;
  rawPayload: Record<string, unknown>;
  orderId: string | null;
  providerPaymentId: string | null;
  paidAmountCentavos: number | null;
  outcome: "succeeded" | "failed" | "expired" | "ignored";
}): Promise<{ status: "processed" | "ignored_duplicate" | "ignored" }> {
  const admin = createSupabaseAdminClient();
  if (!admin) {
    throw new Error("Supabase service credentials are not configured.");
  }

  // Webhook replay guard via unique event_id
  const { data: existingEvent } = await admin
    .from("payment_events")
    .select("id, processing_status")
    .eq("event_id", params.eventId)
    .maybeSingle();

  if (existingEvent) {
    return { status: "ignored_duplicate" };
  }

  let paymentQuery = admin.from("payments").select("*");
  if (params.orderId) {
    paymentQuery = paymentQuery.eq("order_id", params.orderId);
  } else if (params.providerPaymentId) {
    paymentQuery = paymentQuery.eq("provider_payment_id", params.providerPaymentId);
  }
  const { data: payment } = await paymentQuery.maybeSingle();

  const { error: eventInsertError } = await admin.from("payment_events").insert({
    payment_id: payment?.id ?? null,
    provider: params.provider,
    event_id: params.eventId,
    event_type: params.eventType,
    signature_verified: true,
    payload_hash: params.payloadHash,
    raw_payload: params.rawPayload,
    processing_status: "received",
  });

  if (eventInsertError) {
    return { status: "ignored_duplicate" };
  }

  if (!payment || params.outcome === "ignored") {
    await admin
      .from("payment_events")
      .update({ processing_status: "processed", processed_at: new Date().toISOString() })
      .eq("event_id", params.eventId);
    return { status: "ignored" };
  }

  if (params.outcome === "failed" || params.outcome === "expired") {
    await admin
      .from("payments")
      .update({ status: params.outcome })
      .eq("id", payment.id);
    await admin
      .from("orders")
      .update({ payment_status: "failed" })
      .eq("id", payment.order_id);
    await admin
      .from("payment_events")
      .update({ processing_status: "processed", processed_at: new Date().toISOString() })
      .eq("event_id", params.eventId);
    return { status: "processed" };
  }

  // Verify amount matches server-recorded order total before marking paid!
  if (
    params.paidAmountCentavos !== null &&
    params.paidAmountCentavos < Number(payment.amount_centavos)
  ) {
    await admin
      .from("payment_events")
      .update({
        processing_status: "failed",
        error_message: "Paid amount mismatch against server order total.",
      })
      .eq("event_id", params.eventId);
    throw new Error("Payment amount mismatch.");
  }

  if (payment.status === "succeeded") {
    await admin
      .from("payment_events")
      .update({
        processing_status: "ignored_duplicate",
        processed_at: new Date().toISOString(),
      })
      .eq("event_id", params.eventId);
    return { status: "ignored_duplicate" };
  }

  const nowIso = new Date().toISOString();

  await admin
    .from("payments")
    .update({ status: "succeeded", verified_at: nowIso })
    .eq("id", payment.id);

  await admin
    .from("orders")
    .update({ status: "paid", payment_status: "paid", paid_at: nowIso })
    .eq("id", payment.order_id);

  const { data: suborders } = await admin
    .from("seller_orders")
    .select("*")
    .eq("order_id", payment.order_id);

  const { data: orderItems } = await admin
    .from("order_items")
    .select("*")
    .eq("order_id", payment.order_id);

  for (const sub of suborders ?? []) {
    const subItems = (orderItems ?? []).filter(
      (i) => i.seller_order_id === sub.id,
    );
    const hasPhysical = subItems.some(
      (i) =>
        i.product_type_snapshot === "physical" ||
        i.product_type_snapshot === "hybrid",
    );

    await admin
      .from("seller_orders")
      .update({
        status: hasPhysical ? "awaiting_fulfillment" : "completed",
        delivered_at: hasPhysical ? null : nowIso,
      })
      .eq("id", sub.id);

    // Post immutable financial ledger rows
    await admin.from("financial_ledger").insert([
      {
        entry_type: "gross_sale",
        order_id: payment.order_id,
        seller_order_id: sub.id,
        seller_id: sub.seller_id,
        payment_id: payment.id,
        amount_centavos: sub.subtotal_centavos + sub.shipping_centavos,
        currency: "PHP",
        direction: "credit",
        description: `Gross sale for suborder ${sub.suborder_number}`,
      },
      {
        entry_type: "platform_commission",
        order_id: payment.order_id,
        seller_order_id: sub.id,
        seller_id: sub.seller_id,
        payment_id: payment.id,
        amount_centavos: sub.commission_centavos,
        currency: "PHP",
        direction: "debit",
        description: `Platform commission (${sub.commission_bps} bps) on ${sub.suborder_number}`,
      },
      {
        entry_type: "seller_earning",
        order_id: payment.order_id,
        seller_order_id: sub.id,
        seller_id: sub.seller_id,
        payment_id: payment.id,
        amount_centavos: sub.seller_net_centavos,
        currency: "PHP",
        direction: "credit",
        description: `Net seller earnings for ${sub.suborder_number}`,
      },
    ]);
  }

  for (const item of orderItems ?? []) {
    if (
      item.product_type_snapshot === "digital" ||
      item.product_type_snapshot === "hybrid"
    ) {
      await admin
        .from("order_items")
        .update({ digital_entitlement_active: true })
        .eq("id", item.id);
    }

    if (
      item.product_type_snapshot === "physical" ||
      item.product_type_snapshot === "hybrid"
    ) {
      let invQuery = admin
        .from("product_inventory")
        .select("id, stock_quantity, reserved_quantity")
        .eq("product_id", item.product_id);
      if (item.variant_id) {
        invQuery = invQuery.eq("variant_id", item.variant_id);
      }
      const { data: invRow } = await invQuery.limit(1).maybeSingle();
      if (invRow) {
        await admin
          .from("product_inventory")
          .update({
            stock_quantity: Math.max(0, Number(invRow.stock_quantity) - item.quantity),
            reserved_quantity: Math.max(0, Number(invRow.reserved_quantity) - item.quantity),
          })
          .eq("id", invRow.id);

        await admin.from("inventory_transactions").insert({
          inventory_id: invRow.id,
          product_id: item.product_id,
          delta: -item.quantity,
          reason: "sale",
          reference_type: "order",
          reference_id: payment.order_id,
        });
      }
    }

    const { data: prod } = await admin
      .from("products")
      .select("purchase_count")
      .eq("id", item.product_id)
      .single();

    await admin
      .from("products")
      .update({ purchase_count: Number(prod?.purchase_count ?? 0) + item.quantity })
      .eq("id", item.product_id);
  }

  await admin
    .from("payment_events")
    .update({ processing_status: "processed", processed_at: nowIso })
    .eq("event_id", params.eventId);

  return { status: "processed" };
}
