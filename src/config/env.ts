import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_PLATFORM_NAME: z.string().optional(),
  NEXT_PUBLIC_PLATFORM_TAGLINE: z.string().optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPPORT_EMAIL: z.string().email().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
});

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPER_ADMIN_EMAIL: z.string().email().default("mharronnoah@gmail.com"),
  ADMIN_BOOTSTRAP_SECRET: z.string().optional(),
  PAYMENT_ACTIVE_PROVIDER: z
    .enum(["xendit", "paymongo", "sandbox_manual"])
    .default("sandbox_manual"),
  PAYMENT_SANDBOX_MODE: z.enum(["true", "false"]).default("true"),
  PAYMENT_SANDBOX_SECRET: z.string().optional(),
  XENDIT_SECRET_KEY: z.string().optional(),
  XENDIT_WEBHOOK_TOKEN: z.string().optional(),
  PAYMONGO_SECRET_KEY: z.string().optional(),
  PAYMONGO_WEBHOOK_SECRET: z.string().optional(),
  MALWARE_SCANNER_ENDPOINT: z.string().url().optional().or(z.literal("")),
  MALWARE_SCANNER_API_KEY: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().url().optional().or(z.literal("")),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function getPublicEnv(): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_PLATFORM_NAME: process.env.NEXT_PUBLIC_PLATFORM_NAME,
    NEXT_PUBLIC_PLATFORM_TAGLINE: process.env.NEXT_PUBLIC_PLATFORM_TAGLINE,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPPORT_EMAIL: process.env.NEXT_PUBLIC_SUPPORT_EMAIL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  return parsed.success ? parsed.data : {};
}

/**
 * Server-only environment reader. Throws immediately if imported inside a browser runtime.
 */
export function getServerEnv(): ServerEnv {
  if (typeof window !== "undefined") {
    throw new Error(
      "SECURITY VIOLATION: getServerEnv() must never be called from client-side code.",
    );
  }
  const parsed = serverEnvSchema.safeParse(process.env);
  if (!parsed.success) {
    return {
      SUPER_ADMIN_EMAIL: "mharronnoah@gmail.com",
      PAYMENT_ACTIVE_PROVIDER: "sandbox_manual",
      PAYMENT_SANDBOX_MODE: "true",
    };
  }
  return parsed.data;
}

export interface ConfigurationStatusItem {
  key: string;
  label: string;
  configured: boolean;
  requiredForProduction: boolean;
  purpose: string;
}

export function getPlatformConfigurationStatus(): ConfigurationStatusItem[] {
  const env = getServerEnv();
  return [
    {
      key: "NEXT_PUBLIC_SUPABASE_URL",
      label: "Supabase Project URL",
      configured: Boolean(env.NEXT_PUBLIC_SUPABASE_URL),
      requiredForProduction: true,
      purpose: "Connects Next.js SSR and Auth to your Supabase PostgreSQL instance.",
    },
    {
      key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      label: "Supabase Anon / Publishable Key",
      configured: Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      requiredForProduction: true,
      purpose: "Enables RLS-scoped user sessions and public catalog queries.",
    },
    {
      key: "SUPABASE_SERVICE_ROLE_KEY",
      label: "Supabase Service Role Key",
      configured: Boolean(env.SUPABASE_SERVICE_ROLE_KEY),
      requiredForProduction: true,
      purpose:
        "Server-only privileged key for signed digital file URLs, payment webhooks, and ledger posting.",
    },
    {
      key: "ADMIN_BOOTSTRAP_SECRET",
      label: "Super Admin Bootstrap Secret",
      configured: Boolean(env.ADMIN_BOOTSTRAP_SECRET),
      requiredForProduction: true,
      purpose:
        "Adds a secondary server secret check during one-time super administrator provisioning.",
    },
    {
      key: "PAYMENT_PROVIDER",
      label: `Payment Provider (${env.PAYMENT_ACTIVE_PROVIDER})`,
      configured:
        (env.PAYMENT_ACTIVE_PROVIDER === "xendit" &&
          Boolean(env.XENDIT_SECRET_KEY) &&
          Boolean(env.XENDIT_WEBHOOK_TOKEN)) ||
        (env.PAYMENT_ACTIVE_PROVIDER === "paymongo" &&
          Boolean(env.PAYMONGO_SECRET_KEY) &&
          Boolean(env.PAYMONGO_WEBHOOK_SECRET)),
      requiredForProduction: true,
      purpose:
        "Verifies live PHP payments, webhooks, multi-vendor commission splits, and seller payouts.",
    },
    {
      key: "MALWARE_SCANNER",
      label: "External File Malware Scanner",
      configured: Boolean(env.MALWARE_SCANNER_ENDPOINT),
      requiredForProduction: true,
      purpose:
        "Scans uploaded seller digital deliverables in quarantine before releasing clean files to buyers.",
    },
    {
      key: "UPSTASH_REDIS",
      label: "Distributed Rate Limiter (Upstash Redis)",
      configured: Boolean(
        env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN,
      ),
      requiredForProduction: false,
      purpose:
        "Shares login, registration, and API rate limits across serverless instances.",
    },
  ];
}

export function isSupabaseConfigured(): boolean {
  const pub = getPublicEnv();
  return Boolean(
    pub.NEXT_PUBLIC_SUPABASE_URL && pub.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
