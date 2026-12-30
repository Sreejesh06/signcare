export const runtime = "nodejs";
import { NextRequest, NextResponse } from "next/server";
import { signSpeakFetch, SignSpeakApiError } from "@/lib/signspeak-server";
import { saveRecapJob } from "@/lib/store";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const roomId = req.nextUrl.searchParams.get("room_id") || "standalone";
    const res = await signSpeakFetch(`/sign/generations/${encodeURIComponent(id)}`, {
      method: "GET",
    });
    const data = await res.json();
    const videoUrl = data.output?.url || data.output?.download_url || null;
    const saved = saveRecapJob({
      room_id: roomId,
      generation_id: id,
      status: data.status || "queued",
      summary_text: "",
      avatar: data.avatar || "default-female",
      video_url: videoUrl,
    });
    return NextResponse.json({ recap: saved, raw: data });
  } catch (err) {
    if (err instanceof SignSpeakApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to fetch ASL recap status" }, { status: 500 });
  }
}
