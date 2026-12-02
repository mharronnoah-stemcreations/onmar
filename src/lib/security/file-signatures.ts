import crypto from "node:crypto";
import { getServerEnv } from "@/config/env";
import type { ScanStatus } from "@/types/database";

export const MAX_PAID_DIGITAL_FILE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_PUBLIC_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface AllowedFileRule {
  extensions: string[];
  mimeTypes: string[];
}

export const ALLOWED_DIGITAL_PRODUCT_FORMATS: Record<string, AllowedFileRule> = {
  pdf: { extensions: [".pdf"], mimeTypes: ["application/pdf"] },
  png: { extensions: [".png"], mimeTypes: ["image/png"] },
  jpeg: { extensions: [".jpg", ".jpeg"], mimeTypes: ["image/jpeg"] },
  zip: {
    extensions: [".zip"],
    mimeTypes: ["application/zip", "application/x-zip-compressed"],
  },
  docx: {
    extensions: [".docx"],
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/zip",
    ],
  },
  pptx: {
    extensions: [".pptx"],
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/zip",
    ],
  },
  xlsx: {
    extensions: [".xlsx"],
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/zip",
    ],
  },
  csv: {
    extensions: [".csv"],
    mimeTypes: ["text/csv", "text/plain", "application/csv"],
  },
};

export interface FileInspectionResult {
  valid: boolean;
  detectedMimeType: string;
  sha256Checksum: string;
  scanStatus: ScanStatus;
  reason?: string;
  scannerUsed: "external" | "builtin_signature_validator";
}

function startsWithBytes(buf: Uint8Array, prefix: number[]): boolean {
  if (buf.length < prefix.length) return false;
  return prefix.every((byte, idx) => buf[idx] === byte);
}

export function hasDangerousExecutableHeader(buf: Uint8Array): boolean {
  // Windows PE (MZ), Linux ELF, Mach-O, Shebang script, HTML/SVG scripts
  if (startsWithBytes(buf, [0x4d, 0x5a])) return true; // MZ
  if (startsWithBytes(buf, [0x7f, 0x45, 0x4c, 0x46])) return true; // ELF
  if (
    startsWithBytes(buf, [0xfe, 0xed, 0xfa, 0xce]) ||
    startsWithBytes(buf, [0xfe, 0xed, 0xfa, 0xcf]) ||
    startsWithBytes(buf, [0xcf, 0xfa, 0xed, 0xfe])
  ) {
    return true; // Mach-O
  }
  if (startsWithBytes(buf, [0x23, 0x21])) return true; // #!
  const headText = Buffer.from(buf.slice(0, 256)).toString("utf8").trimStart().toLowerCase();
  if (
    headText.startsWith("<script") ||
    headText.startsWith("<!doctype html") ||
    headText.startsWith("<html") ||
    headText.startsWith("<svg")
  ) {
    return true;
  }
  return false;
}

export function detectMimeFromMagicBytes(
  buf: Uint8Array,
  fileName: string,
): string | null {
  const lower = fileName.toLowerCase();

  if (startsWithBytes(buf, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return "application/pdf";
  }
  if (startsWithBytes(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (startsWithBytes(buf, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }
  if (
    startsWithBytes(buf, [0x50, 0x4b, 0x03, 0x04]) ||
    startsWithBytes(buf, [0x50, 0x4b, 0x05, 0x06])
  ) {
    if (lower.endsWith(".docx")) {
      return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    }
    if (lower.endsWith(".pptx")) {
      return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    }
    if (lower.endsWith(".xlsx")) {
      return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    }
    if (lower.endsWith(".zip")) {
      return "application/zip";
    }
    return "application/zip";
  }

  // WebP ("RIFF....WEBP")
  if (
    buf.length >= 12 &&
    startsWithBytes(buf, [0x52, 0x49, 0x46, 0x46]) &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }

  // CSV plain-text sanity verification (no null bytes)
  if (lower.endsWith(".csv")) {
    const sample = buf.slice(0, Math.min(buf.length, 4096));
    if (!sample.includes(0x00)) {
      return "text/csv";
    }
  }

  return null;
}

export async function inspectUploadedFile(params: {
  fileName: string;
  declaredMimeType: string;
  buffer: Uint8Array;
  maxBytes?: number;
  allowWebpImageOnly?: boolean;
}): Promise<FileInspectionResult> {
  const maxBytes = params.maxBytes ?? MAX_PAID_DIGITAL_FILE_BYTES;
  const sha256Checksum = crypto
    .createHash("sha256")
    .update(params.buffer)
    .digest("hex");

  if (params.buffer.byteLength === 0 || params.buffer.byteLength > maxBytes) {
    return {
      valid: false,
      detectedMimeType: "application/octet-stream",
      sha256Checksum,
      scanStatus: "failed",
      reason: `File size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      scannerUsed: "builtin_signature_validator",
    };
  }

  if (hasDangerousExecutableHeader(params.buffer)) {
    return {
      valid: false,
      detectedMimeType: "application/x-executable",
      sha256Checksum,
      scanStatus: "infected",
      reason: "Rejected potentially malicious executable or active script header.",
      scannerUsed: "builtin_signature_validator",
    };
  }

  const detectedMimeType = detectMimeFromMagicBytes(params.buffer, params.fileName);
  if (!detectedMimeType) {
    return {
      valid: false,
      detectedMimeType: "application/octet-stream",
      sha256Checksum,
      scanStatus: "failed",
      reason: "File binary signature does not match any approved educational format.",
      scannerUsed: "builtin_signature_validator",
    };
  }

  const lowerName = params.fileName.toLowerCase();
  const extIndex = lowerName.lastIndexOf(".");
  const ext = extIndex >= 0 ? lowerName.slice(extIndex) : "";

  if (params.allowWebpImageOnly) {
    const allowedImages = ["image/png", "image/jpeg", "image/webp"];
    if (!allowedImages.includes(detectedMimeType)) {
      return {
        valid: false,
        detectedMimeType,
        sha256Checksum,
        scanStatus: "failed",
        reason: "Only PNG, JPEG, or WebP images are allowed for public assets.",
        scannerUsed: "builtin_signature_validator",
      };
    }
    return {
      valid: true,
      detectedMimeType,
      sha256Checksum,
      scanStatus: "clean",
      scannerUsed: "builtin_signature_validator",
    };
  }

  const matchingRule = Object.values(ALLOWED_DIGITAL_PRODUCT_FORMATS).find(
    (rule) =>
      rule.extensions.includes(ext) && rule.mimeTypes.includes(detectedMimeType),
  );

  if (!matchingRule) {
    return {
      valid: false,
      detectedMimeType,
      sha256Checksum,
      scanStatus: "failed",
      reason: `Extension (${ext || "none"}) does not match verified signature (${detectedMimeType}).`,
      scannerUsed: "builtin_signature_validator",
    };
  }

  // Optional external malware scanner integration (ClamAV REST / VirusTotal proxy)
  const env = getServerEnv();
  if (env.MALWARE_SCANNER_ENDPOINT) {
    try {
      const scanRes = await fetch(env.MALWARE_SCANNER_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-File-Name": encodeURIComponent(params.fileName),
          ...(env.MALWARE_SCANNER_API_KEY
            ? { Authorization: `Bearer ${env.MALWARE_SCANNER_API_KEY}` }
            : {}),
        },
        body: Buffer.from(params.buffer),
      });

      if (!scanRes.ok) {
        return {
          valid: true,
          detectedMimeType,
          sha256Checksum,
          scanStatus: "quarantined",
          reason: "External malware scanner unavailable; file held in quarantine.",
          scannerUsed: "external",
        };
      }

      const scanJson = (await scanRes.json()) as { clean?: boolean; threat?: string };
      if (!scanJson.clean) {
        return {
          valid: false,
          detectedMimeType,
          sha256Checksum,
          scanStatus: "infected",
          reason: scanJson.threat
            ? `Malware scanner flagged threat: ${scanJson.threat}`
            : "Malware scanner rejected file.",
          scannerUsed: "external",
        };
      }

      return {
        valid: true,
        detectedMimeType,
        sha256Checksum,
        scanStatus: "clean",
        scannerUsed: "external",
      };
    } catch {
      return {
        valid: true,
        detectedMimeType,
        sha256Checksum,
        scanStatus: "quarantined",
        reason: "External malware scanner request failed; file quarantined.",
        scannerUsed: "external",
      };
    }
  }

  // Without external AV scanner configured, signature-verified files stay clean in dev/sandbox
  // or can be marked quarantined if strict mode is desired; documented clearly in security report.
  return {
    valid: true,
    detectedMimeType,
    sha256Checksum,
    scanStatus: "clean",
    scannerUsed: "builtin_signature_validator",
  };
}
