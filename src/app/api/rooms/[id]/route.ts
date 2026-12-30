export const runtime = "nodejs";
import { NextRequest, NextResponse } from "next/server";
import { addTurn, getRoomBundle, upsertIntake } from "@/lib/store";
import { extractIntakeFromTurns } from "@/lib/intake-extractor";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bundle = getRoomBundle(id);
  if (!bundle) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }
  return NextResponse.json(bundle);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bundle = getRoomBundle(id);
  if (!bundle) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }
  const body = await req.json().catch(() => ({}));
  if (typeof body.text !== "string" || !body.text.trim()) {
    return NextResponse.json({ error: "Turn text is required" }, { status: 400 });
  }
  const speaker = body.speaker === "clinician_speech" ? "clinician_speech" : "patient_asl";
  const turn = addTurn({
    room_id: id,
    speaker,
    text: body.text,
    model: typeof body.model === "string" ? body.model : speaker === "patient_asl" ? "iris.5.view" : "asr.1",
    segment_id: typeof body.segment_id === "string" ? body.segment_id : null,
    confidence: typeof body.confidence === "number" ? body.confidence : null,
    latency_ms: typeof body.latency_ms === "number" ? body.latency_ms : null,
  });

  const updatedTurns = [...bundle.turns, turn];
  const extracted = extractIntakeFromTurns(updatedTurns, bundle.intake);
  const intake = upsertIntake(id, extracted);
  return NextResponse.json({ turn, intake }, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bundle = getRoomBundle(id);
  if (!bundle) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }
  const body = await req.json().catch(() => ({}));
  const intake = upsertIntake(id, {
    chief_complaint: typeof body.chief_complaint === "string" ? body.chief_complaint : undefined,
    symptoms: typeof body.symptoms === "string" ? body.symptoms : undefined,
    duration: typeof body.duration === "string" ? body.duration : undefined,
    allergies: typeof body.allergies === "string" ? body.allergies : undefined,
    medications: typeof body.medications === "string" ? body.medications : undefined,
    pain_level: typeof body.pain_level === "string" ? body.pain_level : undefined,
    care_plan_text: typeof body.care_plan_text === "string" ? body.care_plan_text : undefined,
  });
  return NextResponse.json({ intake });
}
