import { NextResponse, type NextRequest } from "next/server";
import { getPaymentProviderAdapter } from "@/lib/payments/providers";
import { applyVerifiedPaymentOutcome } from "@/services/orders";
import { logSecurityEvent } from "@/lib/security/audit";
import { sha256Hex } from "@/lib/security/webhook";
import type { PaymentProviderName } from "@/types/database";

const VALID_PROVIDERS: PaymentProviderName[] = [
  "xendit",
  "paymongo",
  "sandbox_manual",
];

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  if (!VALID_PROVIDERS.includes(provider as PaymentProviderName)) {
    return NextResponse.json({ error: "Unsupported payment provider." }, { status: 404 });
  }

  const rawBody = await request.text();
  const adapter = getPaymentProviderAdapter(provider as PaymentProviderName);

  let parsedEvent;
  try {
    parsedEvent = adapter.verifyAndParseWebhook({
      rawBody,
      headers: request.headers,
    });
  } catch {
    return NextResponse.json({ error: "Malformed webhook payload." }, { status: 400 });
  }

  if (!parsedEvent.valid || !parsedEvent.eventId) {
    await logSecurityEvent({
      eventType: "payment_webhook_signature_failed",
      severity: "high",
      ip: request.headers.get("x-forwarded-for"),
      userAgent: request.headers.get("user-agent"),
      endpoint: `/api/payments/webhook/${provider}`,
      details: { reason: parsedEvent.reason ?? "invalid_signature" },
    });
    return NextResponse.json(
      { error: "Webhook signature verification failed." },
      { status: 401 },
    );
  }

  try {
    const result = await applyVerifiedPaymentOutcome({
      provider: parsedEvent.provider,
      eventId: parsedEvent.eventId,
      eventType: parsedEvent.eventType,
      payloadHash: sha256Hex(rawBody),
      rawPayload: JSON.parse(rawBody) as Record<string, unknown>,
      orderId: parsedEvent.orderId,
      providerPaymentId: parsedEvent.providerPaymentId,
      paidAmountCentavos: parsedEvent.paidAmountCentavos,
      outcome: parsedEvent.outcome,
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Webhook processing failed.",
      },
      { status: 400 },
    );
  }
}
