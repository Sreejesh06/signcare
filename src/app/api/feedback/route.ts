import { NextRequest, NextResponse } from "next/server";
import { signSpeakFetch, SignSpeakApiError } from "@/lib/signspeak-server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const segmentId = typeof body.segment_id === "string" ? body.segment_id.trim() : "";
    const rating = body.rating === "good" ? "good" : "bad";
    const correction = typeof body.correction === "string" ? body.correction.trim() : undefined;

    if (!segmentId) {
      return NextResponse.json({ error: "segment_id is required" }, { status: 400 });
    }

    const payload: Record<string, unknown> = {
      segment_id: segmentId,
      rating,
    };
    if (correction) payload.correction = correction;

    const res = await signSpeakFetch("/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    if (err instanceof SignSpeakApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to submit segment feedback" }, { status: 500 });
  }
}
