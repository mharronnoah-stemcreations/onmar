import { NextResponse, type NextRequest } from "next/server";
import { BRAND } from "@/config/brand";
import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAuthContext } from "@/lib/auth/session";
import { logSecurityEvent } from "@/lib/security/audit";
import { timingSafeEqualString } from "@/lib/security/webhook";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ua = request.headers.get("user-agent") ?? "";

  const rl = await checkRateLimit({
    key: `admin-bootstrap:${ip}`,
    limit: 5,
    windowSeconds: 900,
  });
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  const ctx = await getAuthContext();
  if (!ctx) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (
    ctx.email.toLowerCase() !== BRAND.superAdminEmail.toLowerCase() ||
    !ctx.emailConfirmed
  ) {
    await logSecurityEvent({
      eventType: "unauthorized_admin_bootstrap_attempt",
      severity: "critical",
      userId: ctx.userId,
      ip,
      userAgent: ua,
      endpoint: "/api/admin/bootstrap",
      details: { attempted_email: ctx.email },
    });
    return NextResponse.json(
      { error: "This account is not authorized for super administrator setup." },
      { status: 403 },
    );
  }

  if (ctx.aal !== "aal2") {
    return NextResponse.json(
      {
        error:
          "Administrator MFA verification (aal2) is required before completing provisioning.",
      },
      { status: 403 },
    );
  }

  const env = getServerEnv();
  if (env.ADMIN_BOOTSTRAP_SECRET) {
    const body = (await request.json().catch(() => ({}))) as {
      bootstrapSecret?: string;
    };
    if (
      !body.bootstrapSecret ||
      !timingSafeEqualString(body.bootstrapSecret, env.ADMIN_BOOTSTRAP_SECRET)
    ) {
      await logSecurityEvent({
        eventType: "invalid_admin_bootstrap_secret",
        severity: "high",
        userId: ctx.userId,
        ip,
        userAgent: ua,
        endpoint: "/api/admin/bootstrap",
      });
      return NextResponse.json(
        { error: "Invalid administrator bootstrap secret." },
        { status: 403 },
      );
    }
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase client unavailable." },
      { status: 503 },
    );
  }

  const { data, error } = await supabase.rpc("bootstrap_super_admin");
  if (error) {
    await logSecurityEvent({
      eventType: "admin_bootstrap_rpc_rejected",
      severity: "high",
      userId: ctx.userId,
      ip,
      userAgent: ua,
      endpoint: "/api/admin/bootstrap",
      details: { message: error.message },
    });
    return NextResponse.json(
      { error: error.message || "Provisioning failed." },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, result: data });
}
