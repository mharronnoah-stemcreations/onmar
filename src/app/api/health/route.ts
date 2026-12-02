import { NextResponse } from "next/server";
import { getPlatformConfigurationStatus } from "@/config/env";
import { BRAND } from "@/config/brand";

export async function GET() {
  const config = getPlatformConfigurationStatus();
  return NextResponse.json({
    status: "ok",
    platform: BRAND.name,
    timestamp: new Date().toISOString(),
    integrations: config.map((item) => ({
      key: item.key,
      label: item.label,
      configured: item.configured,
      requiredForProduction: item.requiredForProduction,
    })),
  });
}
