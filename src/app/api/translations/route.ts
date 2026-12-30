export const runtime = "nodejs";
import { NextRequest, NextResponse } from "next/server";
import { signSpeakFetch, SignSpeakApiError } from "@/lib/signspeak-server";
import { logTelemetry } from "@/lib/store";

const ALLOWED_MODELS = new Set(["iris.5.glimpse", "iris.5.glance", "iris.5.view", "iris.5.gaze"]);

async function waitForFileReady(fileId: string, maxAttempts = 20): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await signSpeakFetch(`/files/${encodeURIComponent(fileId)}`, { method: "GET" });
    const data = await res.json();
    if (data.status === "ready") return;
    if (data.status === "rejected" || data.status === "failed") {
      throw new SignSpeakApiError(422, data.error?.message || "Uploaded media was rejected by Sign-Speak", "file_rejected", data);
    }
    await new Promise((r) => setTimeout(r, 800));
  }
}

export async function POST(req: NextRequest) {
  const t0 = Date.now();
  try {
    const contentType = req.headers.get("content-type") || "";
    let model = "iris.5.gaze";
    let roomId: string | null = null;
    let inputObj: Record<string, unknown>;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      const reqModel = form.get("model");
      const reqRoom = form.get("room_id");
      if (typeof reqModel === "string" && ALLOWED_MODELS.has(reqModel)) model = reqModel;
      if (typeof reqRoom === "string") roomId = reqRoom;
      if (!(file instanceof File) || file.size === 0) {
        return NextResponse.json({ error: "A video file is required" }, { status: 400 });
      }

      // Sign-Speak requires purpose BEFORE file in multipart upload
      const uploadForm = new FormData();
      uploadForm.append("purpose", "input");
      uploadForm.append("file", file, file.name || "asl-clip.mp4");

      const fileRes = await signSpeakFetch("/files", {
        method: "POST",
        body: uploadForm,
      });
      const fileData = await fileRes.json();
      await waitForFileReady(fileData.id);
      inputObj = { file_id: fileData.id };
    } else {
      const body = await req.json().catch(() => ({}));
      if (typeof body.model === "string" && ALLOWED_MODELS.has(body.model)) model = body.model;
      if (typeof body.room_id === "string") roomId = body.room_id;
      if (typeof body.url !== "string" || !body.url.startsWith("http")) {
        return NextResponse.json({ error: "Provide a video file upload or valid https video url" }, { status: 400 });
      }
      inputObj = { url: body.url };
    }

    const txRes = await signSpeakFetch("/sign/translations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      idempotent: true,
      body: JSON.stringify({
        model,
        input: inputObj,
        response_format: "srt",
      }),
    });

    const txData = await txRes.json();
    logTelemetry({
      room_id: roomId,
      event_type: "sign.translation.created",
      model,
      latency_ms: Date.now() - t0,
    });

    return NextResponse.json(txData, { status: 202 });
  } catch (err) {
    if (err instanceof SignSpeakApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code, details: err.details },
        { status: err.status }
      );
    }
    return NextResponse.json({ error: "Failed to start sign translation" }, { status: 500 });
  }
}
