import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import {
  learningCollectionSchema,
  learningJourneySchema,
  reportSchema,
  reviewSchema,
  shippingAddressSchema,
} from "@/lib/validators";
import { slugify } from "@/lib/utils";
import { logAuditEvent } from "@/lib/security/audit";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const action = body.action;
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const userId = auth.ctx.userId;

  if (action === "toggle_wishlist") {
    const productId = String(body.productId ?? "");
    const { data: wl } = await supabase
      .from("wishlists")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();

    if (!wl) {
      return NextResponse.json({ error: "Wishlist unavailable." }, { status: 404 });
    }

    const { data: existing } = await supabase
      .from("wishlist_items")
      .select("id")
      .eq("wishlist_id", wl.id)
      .eq("product_id", productId)
      .maybeSingle();

    if (existing) {
      await supabase.from("wishlist_items").delete().eq("id", existing.id);
      return NextResponse.json({ ok: true, saved: false });
    }

    await supabase
      .from("wishlist_items")
      .insert({ wishlist_id: wl.id, product_id: productId });
    return NextResponse.json({ ok: true, saved: true });
  }

  if (action === "create_collection") {
    const parsed = learningCollectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid collection." },
        { status: 400 },
      );
    }
    const slug = `${slugify(parsed.data.title)}-${Date.now().toString(36).slice(-4)}`;
    const { data, error } = await supabase
      .from("learning_collections")
      .insert({
        user_id: userId,
        title: parsed.data.title,
        slug,
        description: parsed.data.description,
        visibility: parsed.data.visibility,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, collection: data });
  }

  if (action === "add_to_collection") {
    const { error } = await supabase.from("collection_items").insert({
      collection_id: String(body.collectionId ?? ""),
      product_id: String(body.productId ?? ""),
      note: String(body.note ?? "").slice(0, 300),
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === "remove_from_collection") {
    await supabase
      .from("collection_items")
      .delete()
      .eq("collection_id", String(body.collectionId ?? ""))
      .eq("product_id", String(body.productId ?? ""));
    return NextResponse.json({ ok: true });
  }

  if (action === "create_journey") {
    const parsed = learningJourneySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid journey." },
        { status: 400 },
      );
    }
    const { data, error } = await supabase
      .from("learning_journeys")
      .insert({
        user_id: userId,
        title: parsed.data.title,
        goal_description: parsed.data.goalDescription,
        target_level: parsed.data.targetLevel,
        visibility: parsed.data.visibility,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, journey: data });
  }

  if (action === "add_to_journey") {
    const { error } = await supabase.from("journey_items").insert({
      journey_id: String(body.journeyId ?? ""),
      product_id: String(body.productId ?? ""),
      step_order: Math.max(1, Number(body.stepOrder ?? 1)),
      step_note: String(body.stepNote ?? "").slice(0, 300),
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === "update_journey_item_status") {
    const status = String(body.status ?? "planned");
    if (!["planned", "in_progress", "completed"].includes(status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }
    await supabase
      .from("journey_items")
      .update({ status })
      .eq("id", String(body.journeyItemId ?? ""));
    return NextResponse.json({ ok: true });
  }

  if (action === "submit_review") {
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review." },
        { status: 400 },
      );
    }

    const { data: prod } = await supabase
      .from("products")
      .select("seller_id")
      .eq("id", parsed.data.productId)
      .single();
    if (!prod) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const { error } = await supabase.from("reviews").insert({
      product_id: parsed.data.productId,
      customer_id: userId,
      seller_id: prod.seller_id,
      order_item_id: parsed.data.orderItemId,
      rating: parsed.data.rating,
      title: parsed.data.title,
      body: parsed.data.body,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  if (action === "submit_report") {
    const parsed = reportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid report." },
        { status: 400 },
      );
    }
    if (parsed.data.targetType === "product") {
      const { error } = await supabase.from("product_reports").insert({
        product_id: parsed.data.targetId,
        reporter_id: userId,
        reason_category: parsed.data.reasonCategory,
        details: parsed.data.details,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    } else {
      const { error } = await supabase.from("seller_reports").insert({
        seller_id: parsed.data.targetId,
        reporter_id: userId,
        reason_category: parsed.data.reasonCategory,
        details: parsed.data.details,
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "save_shipping_address") {
    const parsed = shippingAddressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid address." },
        { status: 400 },
      );
    }
    const { data, error } = await supabase
      .from("shipping_addresses")
      .insert({
        user_id: userId,
        recipient_name: parsed.data.recipientName,
        phone: parsed.data.phone,
        address_line1: parsed.data.addressLine1,
        address_line2: parsed.data.addressLine2,
        barangay: parsed.data.barangay,
        city: parsed.data.city,
        province: parsed.data.province,
        postal_code: parsed.data.postalCode,
        is_default: parsed.data.isDefault,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true, address: data });
  }

  if (action === "update_profile_and_preferences") {
    await supabase
      .from("profiles")
      .update({
        full_name: String(body.fullName ?? "").slice(0, 120),
        display_name: String(body.displayName ?? "").slice(0, 120),
        bio: String(body.bio ?? "").slice(0, 1000),
      })
      .eq("id", userId);

    await supabase
      .from("user_preferences")
      .upsert({
        user_id: userId,
        preferred_subjects: Array.isArray(body.preferredSubjects)
          ? body.preferredSubjects.map(String).slice(0, 15)
          : [],
        preferred_academic_levels: Array.isArray(body.preferredAcademicLevels)
          ? body.preferredAcademicLevels.map(String).slice(0, 10)
          : [],
        preferred_learning_goals: Array.isArray(body.preferredLearningGoals)
          ? body.preferredLearningGoals.map(String).slice(0, 10)
          : [],
      })
      .eq("user_id", userId);

    return NextResponse.json({ ok: true });
  }

  if (action === "mark_notifications_read") {
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false);
    return NextResponse.json({ ok: true });
  }

  if (action === "request_account_deletion") {
    await supabase
      .from("profiles")
      .update({ account_status: "deletion_requested" })
      .eq("id", userId);
    await logAuditEvent({
      actorId: userId,
      actorRole: "customer",
      action: "account_deletion_requested",
      resourceType: "profiles",
      resourceId: userId,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
