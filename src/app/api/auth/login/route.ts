import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { BRAND } from "@/config/brand";
import { getPublicEnv } from "@/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  hashIpAddress,
  logAuditEvent,
  logSecurityEvent,
} from "@/lib/security/audit";
import { loginSchema } from "@/lib/validators";

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ua = request.headers.get("user-agent") ?? "";

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid email and password are required." },
      { status: 400 },
    );
  }

  const emailLower = parsed.data.email.toLowerCase();
  const rl = await checkRateLimit({
    key: `login:${ip}:${emailLower}`,
    limit: 8,
    windowSeconds: 900,
  });

  if (!rl.allowed) {
    await logSecurityEvent({
      eventType: "login_brute_force_throttled",
      severity: "high",
      ip,
      userAgent: ua,
      endpoint: "/api/auth/login",
      details: { email_domain: emailLower.split("@")[1] ?? "unknown" },
    });
    return NextResponse.json(
      { error: "Too many login attempts. Please wait 15 minutes." },
      { status: 429 },
    );
  }

  const pubEnv = getPublicEnv();
  if (!pubEnv.NEXT_PUBLIC_SUPABASE_URL || !pubEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json(
      { error: "Supabase authentication is not configured." },
      { status: 503 },
    );
  }

  // Capture outgoing Supabase auth cookies explicitly so NextResponse always emits Set-Cookie
  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];

  const supabase = createServerClient(
    pubEnv.NEXT_PUBLIC_SUPABASE_URL,
    pubEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const cookie of cookiesToSet) {
            pendingCookies.push({
              name: cookie.name,
              value: cookie.value,
              options: cookie.options as Record<string, unknown> | undefined,
            });
          }
        },
      },
    },
  );

  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailLower,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    const errMsg = (error?.message ?? "").toLowerCase();
    const isUnconfirmed = errMsg.includes("email not confirmed");
    const isApiKeyIssue =
      errMsg.includes("invalid api key") || errMsg.includes("api key");

    await logSecurityEvent({
      eventType: "login_failed",
      severity: isApiKeyIssue ? "high" : "low",
      ip,
      userAgent: ua,
      endpoint: "/api/auth/login",
      details: {
        reason: isUnconfirmed
          ? "email_not_confirmed"
          : isApiKeyIssue
            ? "supabase_api_key_error"
            : "invalid_credentials",
      },
    });

    if (isApiKeyIssue) {
      return NextResponse.json(
        {
          error:
            "Supabase API key configuration mismatch. Verify NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY and redeploy.",
        },
        { status: 503 },
      );
    }

    if (isUnconfirmed) {
      return NextResponse.json(
        {
          error:
            "Email address not verified yet. Please click the confirmation link in your inbox (or verify the user in Supabase Auth).",
        },
        { status: 403 },
      );
    }

    return NextResponse.json(
      { error: "Invalid email or password." },
      { status: 401 },
    );
  }

  const admin = createSupabaseAdminClient();
  let accountStatus = "active";
  let hasSuperAdminRole = false;

  if (admin) {
    let { data: profile } = await admin
      .from("profiles")
      .select("account_status")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profile) {
      const fullName =
        String(data.user.user_metadata?.full_name ?? "").trim() ||
        (data.user.email ?? "").split("@")[0] ||
        "User";
      await admin.from("profiles").upsert({
        id: data.user.id,
        email: (data.user.email ?? emailLower).toLowerCase(),
        full_name: fullName,
        display_name: fullName,
      });
      await admin
        .from("user_preferences")
        .upsert({ user_id: data.user.id }, { onConflict: "user_id" });
      await admin
        .from("carts")
        .upsert({ user_id: data.user.id }, { onConflict: "user_id" });
      await admin
        .from("wishlists")
        .upsert({ user_id: data.user.id }, { onConflict: "user_id" });
      await admin.from("user_roles").upsert(
        {
          user_id: data.user.id,
          role: "customer",
          is_active: true,
          notes: "Backfilled on login",
        },
        { onConflict: "user_id,role" },
      );
      profile = { account_status: "active" };
    }

    accountStatus = profile?.account_status ?? "active";

    if (accountStatus === "suspended") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "This account has been suspended by an administrator." },
        { status: 403 },
      );
    }

    const { data: superRole } = await admin
      .from("user_roles")
      .select("id")
      .eq("user_id", data.user.id)
      .eq("role", "super_admin")
      .eq("is_active", true)
      .maybeSingle();
    hasSuperAdminRole = Boolean(superRole);

    await admin.from("user_sessions").insert({
      user_id: data.user.id,
      session_label: "Web Login",
      ip_hash: hashIpAddress(ip),
      user_agent: ua.slice(0, 200),
    });
  } else {
    // Fallback self-heal when SUPABASE_SERVICE_ROLE_KEY is not configured yet
    const { data: userProfile } = await supabase
      .from("profiles")
      .select("account_status")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!userProfile) {
      const fullName =
        String(data.user.user_metadata?.full_name ?? "").trim() ||
        (data.user.email ?? "").split("@")[0] ||
        "User";
      await supabase.from("profiles").upsert({
        id: data.user.id,
        email: (data.user.email ?? emailLower).toLowerCase(),
        full_name: fullName,
        display_name: fullName,
      });
    } else if (userProfile.account_status === "suspended") {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "This account has been suspended by an administrator." },
        { status: 403 },
      );
    }
  }

  await logAuditEvent({
    actorId: data.user.id,
    actorRole: "authenticated",
    action: "user_logged_in",
    resourceType: "auth",
    resourceId: data.user.id,
    ip,
    userAgent: ua,
  });

  const isOwnerEmail =
    (data.user.email ?? emailLower).toLowerCase() ===
    BRAND.superAdminEmail.toLowerCase();

  const defaultRedirect = isOwnerEmail
    ? hasSuperAdminRole
      ? "/admin"
      : "/admin/setup"
    : "/dashboard";

  const response = NextResponse.json({
    ok: true,
    userId: data.user.id,
    defaultRedirect,
    aal: data.session?.access_token ? "session_active" : "mfa_pending",
  });

  for (const cookie of pendingCookies) {
    response.cookies.set(cookie.name, cookie.value, cookie.options);
  }

  return response;
}
