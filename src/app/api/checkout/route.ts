import { NextResponse, type NextRequest } from "next/server";
import { requireApiAuth } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { checkoutRequestSchema } from "@/lib/validators";
import { resolveAppOrigin } from "@/lib/utils";
import { createMultiVendorCheckoutOrder } from "@/services/orders";

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const rl = await checkRateLimit({
    key: `checkout:${auth.ctx.userId}`,
    limit: 12,
    windowSeconds: 300,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many checkout requests. Please wait a moment." },
      { status: 429 },
    );
  }

  const parsed = checkoutRequestSchema.safeParse(
    await request.json().catch(() => ({})),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid checkout payload." },
      { status: 400 },
    );
  }

  try {
    const result = await createMultiVendorCheckoutOrder({
      customerId: auth.ctx.userId,
      customerEmail: auth.ctx.email,
      shippingAddressId: parsed.data.shippingAddressId,
      idempotencyKey: parsed.data.idempotencyKey,
      appOrigin: resolveAppOrigin(request.nextUrl.origin),
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to process checkout.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
