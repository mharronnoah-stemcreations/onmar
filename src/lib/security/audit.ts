import crypto from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const REDACTED_KEY_PATTERN =
  /password|secret|token|authorization|cookie|service_role|api_key|cvv|cvc|card_number/i;

export function sanitizeAuditDetails(
  input: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!input) return {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEY_PATTERN.test(key)) {
      out[key] = "[REDACTED]";
    } else if (value && typeof value === "object" && !Array.isArray(value)) {
      out[key] = sanitizeAuditDetails(value as Record<string, unknown>);
    } else {
      out[key] = value;
    }
  }
  return out;
}

export function hashIpAddress(ip: string | null | undefined): string | null {
  if (!ip) return null;
  return crypto.createHash("sha256").update(`ip:${ip.trim()}`).digest("hex").slice(0, 32);
}

export async function logAuditEvent(params: {
  actorId?: string | null;
  actorRole?: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  details?: Record<string, unknown>;
  ip?: string | null;
  userAgent?: string | null;
}) {
  const admin = createSupabaseAdminClient();
  if (!admin) return;

  await admin.from("audit_logs").insert({
    actor_id: params.actorId ?? null,
    actor_role: params.actorRole ?? "system",
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId ?? null,
    details: sanitizeAuditDetails(params.details),
    ip_hash: hashIpAddress(params.ip),
    user_agent: params.userAgent?.slice(0, 250) ?? null,
  });
}

export async function logSecurityEvent(params: {
  eventType: string;
  severity: "info" | "low" | "medium" | "high" | "critical";
  userId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  endpoint?: string | null;
  details?: Record<string, unknown>;
}) {
  const admin = createSupabaseAdminClient();
  if (!admin) return;

  await admin.from("security_events").insert({
    event_type: params.eventType,
    severity: params.severity,
    user_id: params.userId ?? null,
    ip_hash: hashIpAddress(params.ip),
    user_agent: params.userAgent?.slice(0, 250) ?? null,
    endpoint: params.endpoint?.slice(0, 200) ?? null,
    details: sanitizeAuditDetails(params.details),
  });
}

export async function logModerationEvent(params: {
  moderatorId: string;
  targetType: "product" | "seller" | "review" | "report" | "user" | "collection";
  targetId: string;
  action: string;
  reason?: string;
  previousState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
}) {
  const admin = createSupabaseAdminClient();
  if (!admin) return;

  await admin.from("moderation_logs").insert({
    moderator_id: params.moderatorId,
    target_type: params.targetType,
    target_id: params.targetId,
    action: params.action,
    reason: params.reason ?? "",
    previous_state: params.previousState
      ? sanitizeAuditDetails(params.previousState)
      : null,
    new_state: params.newState ? sanitizeAuditDetails(params.newState) : null,
  });
}
