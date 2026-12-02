import { getServerEnv } from "@/config/env";
import {
  verifyPayMongoWebhookSignature,
  verifySandboxWebhookSignature,
  verifyXenditCallbackToken,
} from "@/lib/security/webhook";
import type { PaymentProviderName } from "@/types/database";

export interface CheckoutSessionInput {
  orderId: string;
  orderNumber: string;
  amountCentavos: number;
  currency: "PHP";
  customerEmail: string;
  idempotencyKey: string;
  successUrl: string;
  cancelUrl: string;
  description: string;
}

export interface CheckoutSessionResult {
  provider: PaymentProviderName;
  configured: boolean;
  providerPaymentId: string | null;
  checkoutUrl: string | null;
  status: "pending" | "requires_configuration";
  message: string;
}

export interface VerifiedWebhookEvent {
  valid: boolean;
  provider: PaymentProviderName;
  eventId: string;
  eventType: string;
  providerPaymentId: string | null;
  orderId: string | null;
  paidAmountCentavos: number | null;
  outcome: "succeeded" | "failed" | "expired" | "ignored";
  reason?: string;
}

export interface PaymentProviderAdapter {
  readonly name: PaymentProviderName;
  isConfigured(): boolean;
  createCheckoutSession(
    input: CheckoutSessionInput,
  ): Promise<CheckoutSessionResult>;
  verifyAndParseWebhook(params: {
    rawBody: string;
    headers: Headers;
  }): VerifiedWebhookEvent;
}

class XenditPaymentAdapter implements PaymentProviderAdapter {
  readonly name: PaymentProviderName = "xendit";

  isConfigured(): boolean {
    const env = getServerEnv();
    return Boolean(env.XENDIT_SECRET_KEY && env.XENDIT_WEBHOOK_TOKEN);
  }

  async createCheckoutSession(
    input: CheckoutSessionInput,
  ): Promise<CheckoutSessionResult> {
    const env = getServerEnv();
    if (!env.XENDIT_SECRET_KEY) {
      return {
        provider: "xendit",
        configured: false,
        providerPaymentId: null,
        checkoutUrl: null,
        status: "requires_configuration",
        message:
          "Xendit API credentials (XENDIT_SECRET_KEY, XENDIT_WEBHOOK_TOKEN) are not configured.",
      };
    }

    const authHeader = Buffer.from(`${env.XENDIT_SECRET_KEY}:`).toString(
      "base64",
    );
    const response = await fetch("https://api.xendit.co/v2/invoices", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        external_id: input.orderId,
        amount: input.amountCentavos / 100,
        currency: input.currency,
        payer_email: input.customerEmail,
        description: input.description,
        success_redirect_url: input.successUrl,
        failure_redirect_url: input.cancelUrl,
      }),
    });

    if (!response.ok) {
      return {
        provider: "xendit",
        configured: true,
        providerPaymentId: null,
        checkoutUrl: null,
        status: "requires_configuration",
        message: `Xendit invoice creation returned HTTP ${response.status}.`,
      };
    }

    const data = (await response.json()) as { id?: string; invoice_url?: string };
    return {
      provider: "xendit",
      configured: true,
      providerPaymentId: data.id ?? null,
      checkoutUrl: data.invoice_url ?? null,
      status: "pending",
      message: "Hosted Xendit invoice session created.",
    };
  }

  verifyAndParseWebhook(params: {
    rawBody: string;
    headers: Headers;
  }): VerifiedWebhookEvent {
    const env = getServerEnv();
    const callbackToken = params.headers.get("x-callback-token");
    if (
      !env.XENDIT_WEBHOOK_TOKEN ||
      !verifyXenditCallbackToken(callbackToken, env.XENDIT_WEBHOOK_TOKEN)
    ) {
      return {
        valid: false,
        provider: "xendit",
        eventId: "",
        eventType: "unknown",
        providerPaymentId: null,
        orderId: null,
        paidAmountCentavos: null,
        outcome: "ignored",
        reason: "Invalid Xendit callback verification token.",
      };
    }

    const payload = JSON.parse(params.rawBody) as {
      id?: string;
      external_id?: string;
      status?: string;
      amount?: number;
    };
    const status = (payload.status ?? "").toUpperCase();
    const outcome =
      status === "PAID" || status === "SETTLED"
        ? "succeeded"
        : status === "EXPIRED"
          ? "expired"
          : status === "FAILED"
            ? "failed"
            : "ignored";

    return {
      valid: true,
      provider: "xendit",
      eventId: `xendit:${payload.id ?? ""}:${status}`,
      eventType: `invoice.${status.toLowerCase()}`,
      providerPaymentId: payload.id ?? null,
      orderId: payload.external_id ?? null,
      paidAmountCentavos:
        typeof payload.amount === "number"
          ? Math.round(payload.amount * 100)
          : null,
      outcome,
    };
  }
}

class PayMongoPaymentAdapter implements PaymentProviderAdapter {
  readonly name: PaymentProviderName = "paymongo";

  isConfigured(): boolean {
    const env = getServerEnv();
    return Boolean(env.PAYMONGO_SECRET_KEY && env.PAYMONGO_WEBHOOK_SECRET);
  }

  async createCheckoutSession(
    input: CheckoutSessionInput,
  ): Promise<CheckoutSessionResult> {
    const env = getServerEnv();
    if (!env.PAYMONGO_SECRET_KEY) {
      return {
        provider: "paymongo",
        configured: false,
        providerPaymentId: null,
        checkoutUrl: null,
        status: "requires_configuration",
        message:
          "PayMongo credentials (PAYMONGO_SECRET_KEY, PAYMONGO_WEBHOOK_SECRET) are not configured.",
      };
    }

    const authHeader = Buffer.from(`${env.PAYMONGO_SECRET_KEY}:`).toString(
      "base64",
    );
    const response = await fetch(
      "https://api.paymongo.com/v1/checkout_sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          data: {
            attributes: {
              billing: { email: input.customerEmail },
              description: input.description,
              line_items: [
                {
                  currency: input.currency,
                  amount: input.amountCentavos,
                  name: `Order ${input.orderNumber}`,
                  quantity: 1,
                },
              ],
              payment_method_types: ["gcash", "paymaya", "card", "qrph"],
              reference_number: input.orderId,
              success_url: input.successUrl,
              cancel_url: input.cancelUrl,
            },
          },
        }),
      },
    );

    if (!response.ok) {
      return {
        provider: "paymongo",
        configured: true,
        providerPaymentId: null,
        checkoutUrl: null,
        status: "requires_configuration",
        message: `PayMongo checkout session returned HTTP ${response.status}.`,
      };
    }

    const json = (await response.json()) as {
      data?: { id?: string; attributes?: { checkout_url?: string } };
    };
    return {
      provider: "paymongo",
      configured: true,
      providerPaymentId: json.data?.id ?? null,
      checkoutUrl: json.data?.attributes?.checkout_url ?? null,
      status: "pending",
      message: "Hosted PayMongo checkout session created.",
    };
  }

  verifyAndParseWebhook(params: {
    rawBody: string;
    headers: Headers;
  }): VerifiedWebhookEvent {
    const env = getServerEnv();
    const signature = params.headers.get("paymongo-signature");
    const isLive = !(env.PAYMONGO_SECRET_KEY ?? "").startsWith("sk_test_");

    if (
      !env.PAYMONGO_WEBHOOK_SECRET ||
      !verifyPayMongoWebhookSignature(
        params.rawBody,
        signature,
        env.PAYMONGO_WEBHOOK_SECRET,
        isLive,
      )
    ) {
      return {
        valid: false,
        provider: "paymongo",
        eventId: "",
        eventType: "unknown",
        providerPaymentId: null,
        orderId: null,
        paidAmountCentavos: null,
        outcome: "ignored",
        reason: "Invalid PayMongo webhook signature.",
      };
    }

    const json = JSON.parse(params.rawBody) as {
      data?: {
        id?: string;
        attributes?: {
          type?: string;
          data?: {
            id?: string;
            attributes?: {
              reference_number?: string;
              amount?: number;
            };
          };
        };
      };
    };

    const evtType = json.data?.attributes?.type ?? "unknown";
    const inner = json.data?.attributes?.data;
    const outcome =
      evtType === "checkout_session.payment.paid" || evtType === "payment.paid"
        ? "succeeded"
        : evtType === "payment.failed"
          ? "failed"
          : "ignored";

    return {
      valid: true,
      provider: "paymongo",
      eventId: `paymongo:${json.data?.id ?? ""}`,
      eventType: evtType,
      providerPaymentId: inner?.id ?? null,
      orderId: inner?.attributes?.reference_number ?? null,
      paidAmountCentavos: inner?.attributes?.amount ?? null,
      outcome,
    };
  }
}

class SandboxManualAdapter implements PaymentProviderAdapter {
  readonly name: PaymentProviderName = "sandbox_manual";

  isConfigured(): boolean {
    const env = getServerEnv();
    return env.PAYMENT_SANDBOX_MODE === "true" && Boolean(env.PAYMENT_SANDBOX_SECRET);
  }

  async createCheckoutSession(
    input: CheckoutSessionInput,
  ): Promise<CheckoutSessionResult> {
    return {
      provider: "sandbox_manual",
      configured: this.isConfigured(),
      providerPaymentId: `sbx_${input.orderId}`,
      checkoutUrl: `/orders/${input.orderId}?sandbox_payment=pending`,
      status: "pending",
      message:
        "Sandbox mode active: Order created in pending_payment state. Live payment credentials are required before accepting real payments; confirmation requires a signed sandbox webhook.",
    };
  }

  verifyAndParseWebhook(params: {
    rawBody: string;
    headers: Headers;
  }): VerifiedWebhookEvent {
    const env = getServerEnv();
    const signature = params.headers.get("x-sandbox-signature");
    if (
      env.PAYMENT_SANDBOX_MODE !== "true" ||
      !env.PAYMENT_SANDBOX_SECRET ||
      !verifySandboxWebhookSignature(
        params.rawBody,
        signature,
        env.PAYMENT_SANDBOX_SECRET,
      )
    ) {
      return {
        valid: false,
        provider: "sandbox_manual",
        eventId: "",
        eventType: "unknown",
        providerPaymentId: null,
        orderId: null,
        paidAmountCentavos: null,
        outcome: "ignored",
        reason: "Invalid or disabled sandbox webhook signature.",
      };
    }

    const payload = JSON.parse(params.rawBody) as {
      eventId?: string;
      eventType?: string;
      orderId?: string;
      providerPaymentId?: string;
      amountCentavos?: number;
      outcome?: "succeeded" | "failed" | "expired";
    };

    return {
      valid: true,
      provider: "sandbox_manual",
      eventId: payload.eventId ?? "",
      eventType: payload.eventType ?? "sandbox.payment.updated",
      providerPaymentId: payload.providerPaymentId ?? null,
      orderId: payload.orderId ?? null,
      paidAmountCentavos:
        typeof payload.amountCentavos === "number" ? payload.amountCentavos : null,
      outcome: payload.outcome ?? "ignored",
    };
  }
}

export function getPaymentProviderAdapter(
  overrideProvider?: PaymentProviderName,
): PaymentProviderAdapter {
  const env = getServerEnv();
  const provider = overrideProvider ?? env.PAYMENT_ACTIVE_PROVIDER;
  switch (provider) {
    case "xendit":
      return new XenditPaymentAdapter();
    case "paymongo":
      return new PayMongoPaymentAdapter();
    case "sandbox_manual":
    default:
      return new SandboxManualAdapter();
  }
}
