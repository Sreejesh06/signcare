export const runtime = "nodejs";
import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { signSpeakFetch, SignSpeakApiError } from "@/lib/signspeak-server";
import { logTelemetry } from "@/lib/store";

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "speech", 60, 3600_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit reached. Please retry shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  const t0 = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    const voice = body.voice === "default-male" ? "default-male" : "default-female";
    const roomId = typeof body.room_id === "string" ? body.room_id : null;

    const payload: Record<string, unknown> = { voice, language: "en" };
    if (Array.isArray(body.segments) && body.segments.length > 0) {
      payload.segments = body.segments;
    } else if (typeof body.input === "string" && body.input.trim()) {
      payload.input = body.input.trim().slice(0, 4096);
    } else {
      return NextResponse.json({ error: "input or segments is required" }, { status: 400 });
    }

    const res = await signSpeakFetch("/audio/speech", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const audioBuffer = await res.arrayBuffer();
    logTelemetry({
      room_id: roomId,
      event_type: "audio.speech",
      model: voice,
      latency_ms: Date.now() - t0,
    });

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
        "X-SignCare-Latency-Ms": String(Date.now() - t0),
      },
    });
  } catch (err) {
    if (err instanceof SignSpeakApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Speech synthesis failed" }, { status: 500 });
  }
}
