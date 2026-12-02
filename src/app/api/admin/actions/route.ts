import { NextResponse, type NextRequest } from "next/server";
import { requireApiSuperAdmin } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { commissionUpdateSchema } from "@/lib/validators";
import { logAuditEvent, logModerationEvent } from "@/lib/security/audit";
import { slugify } from "@/lib/utils";

export async function POST(request: NextRequest) {
  const auth = await requireApiSuperAdmin();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Admin client unavailable." }, { status: 503 });
  }

  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const action = String(body.action ?? "");
  const adminId = auth.ctx.userId;

  if (action === "review_seller_application") {
    const applicationId = String(body.applicationId ?? "");
    const decision = body.decision === "approve" ? "approved" : "rejected";
    const reviewNotes = String(body.reviewNotes ?? "").slice(0, 1000);

    const { data: app } = await admin
      .from("seller_applications")
      .select("*")
      .eq("id", applicationId)
      .maybeSingle();

    if (!app) {
      return NextResponse.json({ error: "Application not found." }, { status: 404 });
    }

    await admin
      .from("seller_applications")
      .update({
        status: decision,
        reviewer_id: adminId,
        review_notes: reviewNotes,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", applicationId);

    if (decision === "approved") {
      await admin.from("seller_profiles").upsert(
        {
          user_id: app.user_id,
          slug: app.intended_slug,
          studio_name: app.intended_store_name,
          bio: app.description,
          specializations: app.categories ?? [],
          verification_status: "verified",
          status: "active",
        },
        { onConflict: "user_id" },
      );

      await admin.from("user_roles").upsert(
        {
          user_id: app.user_id,
          role: "seller",
          is_active: true,
          granted_by: adminId,
          notes: `Approved seller application ${applicationId}`,
        },
        { onConflict: "user_id,role" },
      );
    }

    await admin.from("notifications").insert({
      user_id: app.user_id,
      type: "seller_application_update",
      title:
        decision === "approved"
          ? "Your Learning Studio has been approved"
          : "Update on your Seller Application",
      message:
        decision === "approved"
          ? "You can now customize your Learning Studio and publish educational resources."
          : reviewNotes || "Your seller application was not approved at this time.",
      action_url: decision === "approved" ? "/seller" : "/apply-seller",
    });

    await logModerationEvent({
      moderatorId: adminId,
      targetType: "seller",
      targetId: app.user_id,
      action: `seller_application_${decision}`,
      reason: reviewNotes,
    });

    await logAuditEvent({
      actorId: adminId,
      actorRole: "super_admin",
      action: `seller_application_${decision}`,
      resourceType: "seller_applications",
      resourceId: applicationId,
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "moderate_product") {
    const productId = String(body.productId ?? "");
    const status = String(body.status ?? "");
    const notes = String(body.notes ?? "").slice(0, 1000);
    if (!["published", "rejected", "suspended"].includes(status)) {
      return NextResponse.json({ error: "Invalid product status." }, { status: 400 });
    }

    const { data: prod } = await admin
      .from("products")
      .select("id, status, title, seller:seller_profiles!inner(user_id)")
      .eq("id", productId)
      .maybeSingle();

    if (!prod) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    await admin
      .from("products")
      .update({
        status,
        moderation_notes: notes,
        approved_by: status === "published" ? adminId : null,
        approved_at: status === "published" ? nowIso : null,
        published_at: status === "published" ? nowIso : null,
      })
      .eq("id", productId);

    const sellerUser = Array.isArray(prod.seller)
      ? prod.seller[0]?.user_id
      : (prod.seller as { user_id?: string })?.user_id;

    if (sellerUser) {
      await admin.from("notifications").insert({
        user_id: sellerUser,
        type: "product_moderation",
        title: `Resource "${prod.title}" is now ${status}`,
        message: notes || `Moderation decision: ${status}.`,
        action_url: "/seller/products",
      });
    }

    await logModerationEvent({
      moderatorId: adminId,
      targetType: "product",
      targetId: productId,
      action: `product_${status}`,
      reason: notes,
      previousState: { status: prod.status },
      newState: { status },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "toggle_user_suspension") {
    const targetUserId = String(body.userId ?? "");
    const suspend = body.suspend === true;
    const reason = String(body.reason ?? "").slice(0, 500);

    if (targetUserId === adminId) {
      return NextResponse.json(
        { error: "Super administrator cannot suspend themselves." },
        { status: 400 },
      );
    }

    await admin
      .from("profiles")
      .update({
        account_status: suspend ? "suspended" : "active",
        suspension_reason: suspend ? reason : null,
        suspended_at: suspend ? new Date().toISOString() : null,
      })
      .eq("id", targetUserId);

    await logModerationEvent({
      moderatorId: adminId,
      targetType: "user",
      targetId: targetUserId,
      action: suspend ? "user_suspended" : "user_reinstated",
      reason,
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "update_seller_privileges") {
    const sellerId = String(body.sellerId ?? "");
    const updateFields: Record<string, unknown> = {};
    if (typeof body.canDirectPublish === "boolean") {
      updateFields.can_direct_publish = body.canDirectPublish;
    }
    if (body.status === "active" || body.status === "suspended") {
      updateFields.status = body.status;
    }
    if (
      body.verificationStatus &&
      ["verified", "rejected", "suspended"].includes(
        String(body.verificationStatus),
      )
    ) {
      updateFields.verification_status = body.verificationStatus;
    }

    await admin
      .from("seller_profiles")
      .update(updateFields)
      .eq("id", sellerId);

    await logModerationEvent({
      moderatorId: adminId,
      targetType: "seller",
      targetId: sellerId,
      action: "seller_privileges_updated",
      newState: updateFields,
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "update_commission") {
    const parsed = commissionUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid commission config." },
        { status: 400 },
      );
    }

    await admin
      .from("commission_settings")
      .update({ is_active: false })
      .eq("is_active", true);

    await admin.from("commission_settings").insert({
      default_commission_bps: parsed.data.defaultCommissionBps,
      min_payout_centavos: Math.round(parsed.data.minPayoutPesos * 100),
      currency: "PHP",
      updated_by: adminId,
      notes: parsed.data.notes,
      is_active: true,
    });

    await logAuditEvent({
      actorId: adminId,
      actorRole: "super_admin",
      action: "commission_settings_updated",
      resourceType: "commission_settings",
      details: {
        default_commission_bps: parsed.data.defaultCommissionBps,
        min_payout_pesos: parsed.data.minPayoutPesos,
      },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "process_payout") {
    const payoutId = String(body.payoutId ?? "");
    const decision = body.decision === "complete" ? "completed" : "rejected";
    const note = String(body.note ?? "").slice(0, 400);

    const { data: payout } = await admin
      .from("seller_payouts")
      .select("*")
      .eq("id", payoutId)
      .maybeSingle();

    if (!payout || !["requested", "approved", "processing"].includes(payout.status)) {
      return NextResponse.json(
        { error: "Payout record is not in a reviewable state." },
        { status: 400 },
      );
    }

    await admin
      .from("seller_payouts")
      .update({
        status: decision,
        approved_by: adminId,
        processed_at: new Date().toISOString(),
        reference_note: note || payout.reference_note,
      })
      .eq("id", payoutId);

    if (decision === "completed") {
      await admin.from("financial_ledger").insert({
        entry_type: "payout_debit",
        seller_id: payout.seller_id,
        payout_id: payout.id,
        amount_centavos: payout.amount_centavos,
        currency: "PHP",
        direction: "debit",
        description: `Completed seller payout ${payout.id}`,
        created_by: adminId,
      });
    }

    await logAuditEvent({
      actorId: adminId,
      actorRole: "super_admin",
      action: `payout_${decision}`,
      resourceType: "seller_payouts",
      resourceId: payoutId,
      details: { amount_centavos: payout.amount_centavos, note },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "process_refund") {
    const refundId = String(body.refundId ?? "");
    const decision = body.decision === "approve" ? "processed" : "rejected";
    const note = String(body.note ?? "").slice(0, 400);

    const { data: refund } = await admin
      .from("refunds")
      .select("*")
      .eq("id", refundId)
      .maybeSingle();

    if (!refund || !["requested", "under_review"].includes(refund.status)) {
      return NextResponse.json({ error: "Refund not reviewable." }, { status: 400 });
    }

    await admin
      .from("refunds")
      .update({
        status: decision,
        approved_by: adminId,
        admin_notes: note,
      })
      .eq("id", refundId);

    if (decision === "processed") {
      await admin
        .from("orders")
        .update({ status: "refunded", payment_status: "refunded" })
        .eq("id", refund.order_id);

      await admin
        .from("order_items")
        .update({ digital_entitlement_active: false })
        .eq("order_id", refund.order_id);

      await admin.from("financial_ledger").insert({
        entry_type: "refund_debit",
        order_id: refund.order_id,
        seller_order_id: refund.seller_order_id,
        refund_id: refund.id,
        amount_centavos: refund.amount_centavos,
        currency: "PHP",
        direction: "debit",
        description: `Processed refund ${refund.id}: ${note}`,
        created_by: adminId,
      });
    }

    await logAuditEvent({
      actorId: adminId,
      actorRole: "super_admin",
      action: `refund_${decision}`,
      resourceType: "refunds",
      resourceId: refundId,
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "create_category") {
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    if (name.length < 2) {
      return NextResponse.json({ error: "Category name required." }, { status: 400 });
    }
    const { error } = await admin.from("categories").insert({
      name,
      slug: slugify(name),
      description,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === "create_subject") {
    const name = String(body.name ?? "").trim();
    const description = String(body.description ?? "").trim();
    const categoryId = body.categoryId ? String(body.categoryId) : null;
    if (name.length < 2) {
      return NextResponse.json({ error: "Subject name required." }, { status: 400 });
    }
    const { error } = await admin.from("subjects").insert({
      name,
      slug: slugify(name),
      category_id: categoryId,
      description,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === "create_announcement") {
    const title = String(body.title ?? "").trim();
    const msg = String(body.body ?? "").trim();
    if (title.length < 3 || msg.length < 5) {
      return NextResponse.json(
        { error: "Title and message are required." },
        { status: 400 },
      );
    }
    await admin.from("platform_announcements").insert({
      title,
      body: msg,
      level: ["info", "notice", "warning"].includes(String(body.level))
        ? String(body.level)
        : "info",
      target_audience: ["all", "customers", "sellers"].includes(
        String(body.targetAudience),
      )
        ? String(body.targetAudience)
        : "all",
      created_by: adminId,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "feature_product") {
    const productId = String(body.productId ?? "");
    const section = String(body.section ?? "featured_resource");
    await admin.from("featured_products").insert({
      product_id: productId,
      section,
      created_by: adminId,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "resolve_report") {
    const reportType = body.reportType === "seller" ? "seller_reports" : "product_reports";
    const reportId = String(body.reportId ?? "");
    const status = body.status === "dismissed" ? "dismissed" : "resolved";
    const notes = String(body.notes ?? "").slice(0, 1000);

    await admin
      .from(reportType)
      .update({
        status,
        resolved_by: adminId,
        resolution_notes: notes,
      })
      .eq("id", reportId);

    return NextResponse.json({ ok: true });
  }

  if (action === "resolve_security_event") {
    await admin
      .from("security_events")
      .update({
        resolved: true,
        resolved_by: adminId,
        resolved_at: new Date().toISOString(),
      })
      .eq("id", String(body.eventId ?? ""));
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown admin action." }, { status: 400 });
}
