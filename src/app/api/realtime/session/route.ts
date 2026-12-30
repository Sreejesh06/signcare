export const runtime = "nodejs";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { signSpeakFetch, SignSpeakApiError } from "@/lib/signspeak-server";
import { logTelemetry } from "@/lib/store";

const ALLOWED_SLR_MODELS = new Set(["iris.5.glance", "iris.5.view", "iris.5.gaze"]);
const ALLOWED_EAGERNESS = new Set(["eager", "balanced", "patient"]);
const ALLOWED_AVATARS = new Set(["v2-subject-1", "v2-subject-2", "v2-subject-3", "default-female", "default-male"]);

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "realtime", 30, 3600_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit reached. Please retry shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  const t0 = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    const slrModel = ALLOWED_SLR_MODELS.has(body.slr_model) ? body.slr_model : "iris.5.view";
    const eagerness = ALLOWED_EAGERNESS.has(body.eagerness) ? body.eagerness : "balanced";
    const avatar = ALLOWED_AVATARS.has(body.avatar) ? body.avatar : "v2-subject-2";
    const continuous = body.continuous !== false;
    const sadEnabled = body.sign_activity_detection !== false;
    const transparentAvatar = body.transparent_avatar !== false;
    const urgency = body.urgency === "urgent" ? "urgent" : "routine";
    const roomId = typeof body.room_id === "string" ? body.room_id : "standalone";

    const betaHeaders: string[] = [];
    if (continuous) betaHeaders.push("slr-continuous");
    if (sadEnabled) betaHeaders.push("sign-activity-detection");

    const slrConfig: Record<string, unknown> = {
      model: slrModel,
      fps: 15,
      interim: { model: "iris.5.glimpse", rate_hz: 2 },
    };
    if (continuous) {
      slrConfig.continuous = true;
      slrConfig.eagerness = eagerness;
    }
    if (sadEnabled) {
      slrConfig.sign_activity_detection = { enabled: true, autotrigger: true };
    }

    const slgConfig: Record<string, unknown> = {
      avatar,
      discourse_management: true,
      fps: 20,
      size: "480p",
      background: transparentAvatar ? "transparent" : "solid",
    };
    if (!transparentAvatar) {
      slgConfig.background_color = "#F7F6F2";
    }

    const payload = {
      expires_after_seconds: 600,
      session: {
        modalities: ["slr", "asr", "slg"],
        slr: slrConfig,
        asr: {
          model: "asr.1",
          hint: "medical symptoms allergies medication dosage clinic pharmacy urgent care",
        },
        slg: slgConfig,
      },
    };

    const res = await signSpeakFetch("/realtime/client_secrets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      betaHeaders,
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    logTelemetry({
      room_id: roomId,
      event_type: "realtime.client_secret_minted",
      model: slrModel,
      latency_ms: Date.now() - t0,
    });

    return NextResponse.json({
      client_secret: data.client_secret,
      ice_servers: data.ice_servers || [],
      session: data.session,
      transparent_avatar: transparentAvatar,
      mint_latency_ms: Date.now() - t0,
    });
  } catch (err) {
    if (err instanceof SignSpeakApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to mint realtime session" }, { status: 500 });
  }
}
