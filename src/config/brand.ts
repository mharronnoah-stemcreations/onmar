/**
 * Centralized Platform Branding Configuration
 *
 * Replace these tokens or set NEXT_PUBLIC_PLATFORM_* environment variables
 * when official branding, logos, and domain details are finalized.
 */
export interface PlatformBrandConfig {
  readonly name: string;
  readonly shortName: string;
  readonly tagline: string;
  readonly description: string;
  readonly supportEmail: string;
  readonly superAdminEmail: string;
  readonly defaultCurrency: "PHP";
  readonly defaultLocale: string;
  readonly logoTextMark: string;
}

export const BRAND: PlatformBrandConfig = {
  name: process.env.NEXT_PUBLIC_PLATFORM_NAME?.trim() || "[PLATFORM_NAME]",
  shortName: process.env.NEXT_PUBLIC_PLATFORM_NAME?.trim() || "[PLATFORM_NAME]",
  tagline:
    process.env.NEXT_PUBLIC_PLATFORM_TAGLINE?.trim() ||
    "Every resource has something to teach. Every creator has something to share.",
  description:
    "A multi-vendor educational marketplace connecting students, educators, institutions, and independent creators through Learning Studios, Collections, and Journeys.",
  supportEmail:
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() || "support@example.com",
  superAdminEmail: "mharronnoah@gmail.com",
  defaultCurrency: "PHP",
  defaultLocale: "en-PH",
  logoTextMark: "EDU",
} as const;
