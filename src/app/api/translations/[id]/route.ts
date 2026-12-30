import { NextRequest, NextResponse } from "next/server";
import { signSpeakFetch, SignSpeakApiError } from "@/lib/signspeak-server";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const res = await signSpeakFetch(`/sign/translations/${encodeURIComponent(id)}`, {
      method: "GET",
    });
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof SignSpeakApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to fetch translation status" }, { status: 500 });
  }
}
