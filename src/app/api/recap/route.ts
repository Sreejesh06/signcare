export const runtime = "nodejs";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { signSpeakFetch, SignSpeakApiError } from "@/lib/signspeak-server";
import { logTelemetry, saveRecapJob } from "@/lib/store";

const ALLOWED_AVATARS = new Set(["v2-subject-1", "v2-subject-2", "v2-subject-3", "default-female", "default-male"]);

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "recap", 20, 3600_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit reached. Please retry shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  const t0 = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    const text = typeof body.text === "string" ? body.text.trim() : "";
    const roomId = typeof body.room_id === "string" ? body.room_id : "standalone";
    const avatar = ALLOWED_AVATARS.has(body.avatar) ? body.avatar : "default-female";

    if (!text) {
      return NextResponse.json({ error: "Care plan text is required" }, { status: 400 });
    }

    const res = await signSpeakFetch("/sign/generations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      idempotent: true,
      body: JSON.stringify({
        model: "slg.3.md",
        input: { text: text.slice(0, 4000) },
        avatar,
      }),
    });

    const data = await res.json();
    const saved = saveRecapJob({
      room_id: roomId,
      generation_id: data.id,
      status: data.status || "queued",
      summary_text: text,
      avatar,
      video_url: data.output?.url || null,
    });

    logTelemetry({
      room_id: roomId,
      event_type: "sign.generation.created",
      model: "slg.3.md",
      latency_ms: Date.now() - t0,
    });

    return NextResponse.json({ recap: saved, raw: data }, { status: 202 });
  } catch (err) {
    if (err instanceof SignSpeakApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to start ASL recap video generation" }, { status: 500 });
  }
}
