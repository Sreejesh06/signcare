export const runtime = "nodejs";
import { NextRequest, NextResponse } from "next/server";
import { createRoom, listRooms } from "@/lib/store";

export async function GET() {
  return NextResponse.json({ rooms: listRooms(20) });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const created = createRoom({
    clinic_name: typeof body.clinic_name === "string" ? body.clinic_name : undefined,
    visit_type: typeof body.visit_type === "string" ? body.visit_type : undefined,
    urgency: body.urgency === "urgent" ? "urgent" : "routine",
    patient_alias: typeof body.patient_alias === "string" ? body.patient_alias : undefined,
  });
  return NextResponse.json(created, { status: 201 });
}
