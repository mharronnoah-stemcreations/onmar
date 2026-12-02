import { describe, expect, it } from "vitest";
import { inspectUploadedFile } from "@/lib/security/file-signatures";
import {
  computeHmacSha256Hex,
  verifyPayMongoWebhookSignature,
  verifySandboxWebhookSignature,
  verifyXenditCallbackToken,
} from "@/lib/security/webhook";
import {
  checkRateLimit,
  clearMemoryRateLimitsForTests,
} from "@/lib/security/rate-limit";

describe("File Upload Security & Magic-Byte Inspection", () => {
  it("accepts a genuine PDF with %PDF- signature", async () => {
    const pdfBytes = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj");
    const result = await inspectUploadedFile({
      fileName: "calculus-reviewer.pdf",
      declaredMimeType: "application/pdf",
      buffer: pdfBytes,
    });
    expect(result.valid).toBe(true);
    expect(result.detectedMimeType).toBe("application/pdf");
    expect(result.scanStatus).toBe("clean");
  });

  it("rejects Windows PE executable disguised with .pdf extension", async () => {
    const exeHeader = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]);
    const result = await inspectUploadedFile({
      fileName: "malware.pdf",
      declaredMimeType: "application/pdf",
      buffer: exeHeader,
    });
    expect(result.valid).toBe(false);
    expect(result.scanStatus).toBe("infected");
  });

  it("rejects HTML/XSS script payload disguised as CSV", async () => {
    const htmlBytes = new TextEncoder().encode(
      "<script>alert('xss')</script>,col2\n1,2",
    );
    const result = await inspectUploadedFile({
      fileName: "grades.csv",
      declaredMimeType: "text/csv",
      buffer: htmlBytes,
    });
    expect(result.valid).toBe(false);
    expect(result.scanStatus).toBe("infected");
  });

  it("rejects ELF binary disguised as PNG image", async () => {
    const elfBytes = new Uint8Array([0x7f, 0x45, 0x4c, 0x46, 0x02, 0x01]);
    const result = await inspectUploadedFile({
      fileName: "cover.png",
      declaredMimeType: "image/png",
      buffer: elfBytes,
      allowWebpImageOnly: true,
    });
    expect(result.valid).toBe(false);
  });

  it("rejects extension/signature mismatch (PNG bytes named .pdf)", async () => {
    const pngBytes = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const result = await inspectUploadedFile({
      fileName: "spoofed.pdf",
      declaredMimeType: "application/pdf",
      buffer: pngBytes,
    });
    expect(result.valid).toBe(false);
  });
});

describe("Webhook Signature & Replay Protection", () => {
  it("verifies valid PayMongo signature and rejects stale timestamp replay", () => {
    const secret = "whsec_test_secret_123";
    const body = JSON.stringify({ data: { id: "evt_1" } });
    const nowTs = Math.floor(Date.now() / 1000);
    const sig = computeHmacSha256Hex(secret, `${nowTs}.${body}`);

    expect(
      verifyPayMongoWebhookSignature(
        body,
        `t=${nowTs},te=${sig},li=invalid`,
        secret,
        false,
      ),
    ).toBe(true);

    // Replay with 15-minute-old timestamp must fail
    const staleTs = nowTs - 900;
    const staleSig = computeHmacSha256Hex(secret, `${staleTs}.${body}`);
    expect(
      verifyPayMongoWebhookSignature(
        body,
        `t=${staleTs},te=${staleSig},li=invalid`,
        secret,
        false,
      ),
    ).toBe(false);
  });

  it("verifies Xendit callback token with constant-time comparison", () => {
    expect(verifyXenditCallbackToken("tok_abc", "tok_abc")).toBe(true);
    expect(verifyXenditCallbackToken("tok_wrong", "tok_abc")).toBe(false);
    expect(verifyXenditCallbackToken(null, "tok_abc")).toBe(false);
  });

  it("verifies Sandbox HMAC webhook signatures", () => {
    const secret = "sandbox_hmac_secret";
    const body = JSON.stringify({ eventId: "sbx_1", outcome: "succeeded" });
    const mac = computeHmacSha256Hex(secret, body);
    expect(verifySandboxWebhookSignature(body, mac, secret)).toBe(true);
    expect(verifySandboxWebhookSignature(body, "tampered", secret)).toBe(false);
  });
});

describe("Brute-Force Rate Limiting", () => {
  it("throttles repeated login attempts exceeding threshold", async () => {
    clearMemoryRateLimitsForTests();
    for (let i = 0; i < 8; i++) {
      const res = await checkRateLimit({
        key: "login:127.0.0.1:attacker@example.com",
        limit: 8,
        windowSeconds: 900,
      });
      expect(res.allowed).toBe(true);
    }

    const blocked = await checkRateLimit({
      key: "login:127.0.0.1:attacker@example.com",
      limit: 8,
      windowSeconds: 900,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });
});
