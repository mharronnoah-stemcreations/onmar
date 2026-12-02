import crypto from "node:crypto";

export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function sha256Hex(payload: string): string {
  return crypto.createHash("sha256").update(payload, "utf8").digest("hex");
}

export function computeHmacSha256Hex(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

/**
 * Verifies PayMongo Paymongo-Signature header:
 * `t=<timestamp>,te=<test_hmac>,li=<live_hmac>`
 */
export function verifyPayMongoWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  isLiveMode: boolean,
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = Object.fromEntries(
    signatureHeader
      .split(",")
      .map((pair) => pair.trim().split("="))
      .filter(([k, v]) => Boolean(k) && Boolean(v)),
  );

  const timestamp = parts.t;
  const providedSig = isLiveMode ? parts.li : parts.te;
  if (!timestamp || !providedSig) return false;

  // Reject stale webhook timestamps older than 5 minutes to curb replay attacks
  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Date.now() / 1000 - tsNum) > 300) {
    return false;
  }

  const expected = computeHmacSha256Hex(
    webhookSecret,
    `${timestamp}.${rawBody}`,
  );
  return timingSafeEqualString(expected, providedSig);
}

/**
 * Verifies Xendit callback verification token (`x-callback-token`).
 */
export function verifyXenditCallbackToken(
  providedToken: string | null,
  expectedToken: string,
): boolean {
  if (!providedToken || !expectedToken) return false;
  return timingSafeEqualString(providedToken, expectedToken);
}

/**
 * Verifies HMAC signature for sandbox test webhooks.
 */
export function verifySandboxWebhookSignature(
  rawBody: string,
  providedHmac: string | null,
  sandboxSecret: string,
): boolean {
  if (!providedHmac || !sandboxSecret) return false;
  const expected = computeHmacSha256Hex(sandboxSecret, rawBody);
  return timingSafeEqualString(expected, providedHmac);
}
