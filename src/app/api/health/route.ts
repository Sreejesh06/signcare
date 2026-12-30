export const runtime = "nodejs";
import { NextResponse } from "next/server";
import { hasSignSpeakApiKey, SIGN_SPEAK_API_BASE } from "@/lib/signspeak-server";
import { getDbStats } from "@/lib/store";

export async function GET() {
  const stats = getDbStats();
  return NextResponse.json({
    ok: true,
    service: "signcare",
    sign_speak_configured: hasSignSpeakApiKey(),
    sign_speak_api_base: SIGN_SPEAK_API_BASE,
    db: stats,
    timestamp: new Date().toISOString(),
  });
}
