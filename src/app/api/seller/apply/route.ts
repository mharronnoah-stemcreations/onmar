import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { sellerApplicationSchema } from "@/lib/validators";
import { logAuditEvent } from "@/lib/security/audit";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (auth.ctx.isSeller) {
    return NextResponse.json(
      { error: "Your account already has an active seller profile." },
      { status: 400 },
    );
  }

  const parsed = sellerApplicationSchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid application data." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { data: pending } = await supabase
    .from("seller_applications")
    .select("id")
    .eq("user_id", auth.ctx.userId)
    .in("status", ["pending", "under_review"])
    .maybeSingle();

  if (pending) {
    return NextResponse.json(
      { error: "You already have a pending seller application under review." },
      { status: 409 },
    );
  }

  const { data: created, error } = await supabase
    .from("seller_applications")
    .insert({
      user_id: auth.ctx.userId,
      intended_store_name: parsed.data.intendedStoreName,
      intended_slug: parsed.data.intendedSlug,
      categories: parsed.data.categories,
      description: parsed.data.description,
      educational_background: parsed.data.educationalBackground,
      sample_links: parsed.data.sampleLinks,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await logAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: "customer",
    action: "seller_application_submitted",
    resourceType: "seller_applications",
    resourceId: created?.id ?? null,
    details: { intended_slug: parsed.data.intendedSlug },
  });

  return NextResponse.json({ ok: true, applicationId: created?.id });
}
