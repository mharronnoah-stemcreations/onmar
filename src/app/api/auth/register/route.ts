import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { logAuditEvent, logSecurityEvent } from "@/lib/security/audit";
import { resolveAppOrigin } from "@/lib/utils";
import {
  customerRegisterSchema,
  sellerRegisterSchema,
} from "@/lib/validators";

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ua = request.headers.get("user-agent") ?? "";

  const rl = await checkRateLimit({
    key: `register:${ip}`,
    limit: 10,
    windowSeconds: 900,
  });

  if (!rl.allowed) {
    await logSecurityEvent({
      eventType: "registration_rate_limited",
      severity: "medium",
      ip,
      userAgent: ua,
      endpoint: "/api/auth/register",
    });
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const accountType = body.accountType === "seller" ? "seller" : "customer";
  const parsed =
    accountType === "seller"
      ? sellerRegisterSchema.safeParse(body)
      : customerRegisterSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Validation failed." },
      { status: 400 },
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      {
        error:
          "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
      },
      { status: 503 },
    );
  }

  const origin = resolveAppOrigin(request.nextUrl.origin);
  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback`,
      data: {
        full_name: parsed.data.fullName,
        display_name: parsed.data.fullName,
      },
    },
  });

  if (signUpError) {
    return NextResponse.json(
      { error: signUpError.message || "Registration failed." },
      { status: 400 },
    );
  }

  const userId = signUpData.user?.id ?? null;

  // If registering as seller, create the initial seller application record
  if (accountType === "seller" && userId) {
    const sellerData = parsed.data as ReturnType<typeof sellerRegisterSchema.parse>;
    const admin = createSupabaseAdminClient();
    if (admin) {
      await admin.from("seller_applications").insert({
        user_id: userId,
        intended_store_name: sellerData.intendedStoreName,
        intended_slug: sellerData.intendedSlug,
        categories: sellerData.categories,
        description: sellerData.storeDescription,
        educational_background: sellerData.educationalBackground,
        status: "pending",
      });
    }
  }

  await logAuditEvent({
    actorId: userId,
    actorRole: "customer",
    action:
      accountType === "seller"
        ? "seller_account_registered"
        : "customer_account_registered",
    resourceType: "profiles",
    resourceId: userId,
    details: { accountType },
    ip,
    userAgent: ua,
  });

  return NextResponse.json({
    ok: true,
    requiresEmailVerification: !signUpData.session,
    message:
      accountType === "seller"
        ? "Account created and seller application submitted. Please verify your email address to continue."
        : "Account created. Please check your email to verify your address.",
  });
}
