import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireApiAuth } from "@/lib/auth/session";
import { safeUrlSchema, slugSchema } from "@/lib/validators";

const studioUpdateSchema = z.object({
  studioName: z.string().trim().min(3).max(100),
  slug: slugSchema,
  tagline: z.string().trim().max(200).default(""),
  bio: z.string().trim().max(3000).default(""),
  specializations: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
  storePolicies: z.string().trim().max(3000).default(""),
  logoUrl: safeUrlSchema.nullable().optional(),
  bannerUrl: safeUrlSchema.nullable().optional(),
  websiteUrl: safeUrlSchema.optional().or(z.literal("")),
});

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!auth.ctx.isSeller || !auth.ctx.sellerProfile) {
    return NextResponse.json({ error: "Seller privileges required." }, { status: 403 });
  }

  const parsed = studioUpdateSchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid studio update." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const { error } = await supabase
    .from("seller_profiles")
    .update({
      studio_name: parsed.data.studioName,
      slug: parsed.data.slug,
      tagline: parsed.data.tagline,
      bio: parsed.data.bio,
      specializations: parsed.data.specializations,
      store_policies: parsed.data.storePolicies,
      logo_url: parsed.data.logoUrl ?? null,
      banner_url: parsed.data.bannerUrl ?? null,
      social_links: parsed.data.websiteUrl
        ? { website: parsed.data.websiteUrl }
        : {},
    })
    .eq("id", auth.ctx.sellerProfile.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
