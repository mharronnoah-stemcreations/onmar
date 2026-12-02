import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireApiAuth } from "@/lib/auth/session";
import { logAuditEvent } from "@/lib/security/audit";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();

  if (admin) {
    await admin
      .from("user_sessions")
      .update({ revoked_at: new Date().toISOString() })
      .eq("user_id", auth.ctx.userId)
      .is("revoked_at", null);
  }

  if (supabase) {
    await supabase.auth.signOut({ scope: "global" });
  }

  await logAuditEvent({
    actorId: auth.ctx.userId,
    actorRole: auth.ctx.roles.join(","),
    action: "sessions_revoked_global",
    resourceType: "auth",
    resourceId: auth.ctx.userId,
    ip: request.headers.get("x-forwarded-for"),
    userAgent: request.headers.get("user-agent"),
  });

  return NextResponse.json({ ok: true });
}
