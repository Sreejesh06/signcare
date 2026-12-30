import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";

export interface RoomRecord {
  id: string;
  code: string;
  clinic_name: string;
  visit_type: string;
  urgency: "routine" | "urgent";
  patient_alias: string;
  created_at: string;
}

export interface TurnRecord {
  id: string;
  room_id: string;
  speaker: "patient_asl" | "clinician_speech";
  text: string;
  model: string;
  segment_id: string | null;
  confidence: number | null;
  latency_ms: number | null;
  created_at: string;
}

export interface IntakeRecord {
  room_id: string;
  chief_complaint: string;
  symptoms: string;
  duration: string;
  allergies: string;
  medications: string;
  pain_level: string;
  care_plan_text: string;
  updated_at: string;
}

export interface RecapJobRecord {
  id: string;
  room_id: string;
  generation_id: string;
  status: string;
  summary_text: string;
  avatar: string;
  video_url: string | null;
  created_at: string;
  updated_at: string;
}

let dbInstance: DatabaseSync | null = null;

function resolveDbPath(): string {
  const isVercel = Boolean(process.env.VERCEL);
  const dir = isVercel ? "/tmp/signcare-data" : path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, "signcare.db");
}

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  const dbPath = resolveDbPath();
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      clinic_name TEXT NOT NULL,
      visit_type TEXT NOT NULL,
      urgency TEXT NOT NULL,
      patient_alias TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS turns (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      speaker TEXT NOT NULL,
      text TEXT NOT NULL,
      model TEXT NOT NULL,
      segment_id TEXT,
      confidence REAL,
      latency_ms INTEGER,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS intake_records (
      room_id TEXT PRIMARY KEY,
      chief_complaint TEXT NOT NULL DEFAULT '',
      symptoms TEXT NOT NULL DEFAULT '',
      duration TEXT NOT NULL DEFAULT '',
      allergies TEXT NOT NULL DEFAULT '',
      medications TEXT NOT NULL DEFAULT '',
      pain_level TEXT NOT NULL DEFAULT '',
      care_plan_text TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS recap_jobs (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      generation_id TEXT NOT NULL,
      status TEXT NOT NULL,
      summary_text TEXT NOT NULL,
      avatar TEXT NOT NULL,
      video_url TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS telemetry (
      id TEXT PRIMARY KEY,
      room_id TEXT,
      event_type TEXT NOT NULL,
      model TEXT,
      input_seconds REAL,
      latency_ms INTEGER,
      created_at TEXT NOT NULL
    );
  `);
  dbInstance = db;
  return db;
}

function makeRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(4);
  let code = "SC-";
  for (let i = 0; i < 4; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export function createRoom(input: {
  clinic_name?: string;
  visit_type?: string;
  urgency?: "routine" | "urgent";
  patient_alias?: string;
}): { room: RoomRecord; intake: IntakeRecord } {
  const db = getDb();
  const now = new Date().toISOString();
  const room: RoomRecord = {
    id: crypto.randomUUID(),
    code: makeRoomCode(),
    clinic_name: (input.clinic_name || "Community Urgent Care & Pharmacy").trim(),
    visit_type: (input.visit_type || "Walk-in Clinical Intake").trim(),
    urgency: input.urgency === "urgent" ? "urgent" : "routine",
    patient_alias: (input.patient_alias || "Patient Room 1").trim(),
    created_at: now,
  };
  db.prepare(
    `INSERT INTO rooms (id, code, clinic_name, visit_type, urgency, patient_alias, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(room.id, room.code, room.clinic_name, room.visit_type, room.urgency, room.patient_alias, room.created_at);

  const intake: IntakeRecord = {
    room_id: room.id,
    chief_complaint: "",
    symptoms: "",
    duration: "",
    allergies: "",
    medications: "",
    pain_level: "",
    care_plan_text: "",
    updated_at: now,
  };
  db.prepare(
    `INSERT INTO intake_records (room_id, chief_complaint, symptoms, duration, allergies, medications, pain_level, care_plan_text, updated_at)
     VALUES (?, '', '', '', '', '', '', '', ?)`
  ).run(room.id, now);

  return { room, intake };
}

export function listRooms(limit = 20): RoomRecord[] {
  const db = getDb();
  return db
    .prepare(`SELECT * FROM rooms ORDER BY created_at DESC LIMIT ?`)
    .all(limit) as unknown as RoomRecord[];
}

export function getRoomBundle(roomId: string): {
  room: RoomRecord;
  turns: TurnRecord[];
  intake: IntakeRecord;
  recaps: RecapJobRecord[];
} | null {
  const db = getDb();
  const room = db.prepare(`SELECT * FROM rooms WHERE id = ?`).get(roomId) as unknown as RoomRecord | undefined;
  if (!room) return null;

  const turns = db
    .prepare(`SELECT * FROM turns WHERE room_id = ? ORDER BY created_at ASC`)
    .all(roomId) as unknown as TurnRecord[];

  let intake = db
    .prepare(`SELECT * FROM intake_records WHERE room_id = ?`)
    .get(roomId) as unknown as IntakeRecord | undefined;

  if (!intake) {
    intake = {
      room_id: roomId,
      chief_complaint: "",
      symptoms: "",
      duration: "",
      allergies: "",
      medications: "",
      pain_level: "",
      care_plan_text: "",
      updated_at: new Date().toISOString(),
    };
  }

  const recaps = db
    .prepare(`SELECT * FROM recap_jobs WHERE room_id = ? ORDER BY created_at DESC`)
    .all(roomId) as unknown as RecapJobRecord[];

  return { room, turns, intake, recaps };
}

export function addTurn(input: {
  room_id: string;
  speaker: "patient_asl" | "clinician_speech";
  text: string;
  model: string;
  segment_id?: string | null;
  confidence?: number | null;
  latency_ms?: number | null;
}): TurnRecord {
  const db = getDb();
  if (input.segment_id) {
    const dup = db
      .prepare(`SELECT * FROM turns WHERE room_id = ? AND segment_id = ? LIMIT 1`)
      .get(input.room_id, input.segment_id) as unknown as TurnRecord | undefined;
    if (dup) return dup;
  }
  const turn: TurnRecord = {
    id: crypto.randomUUID(),
    room_id: input.room_id,
    speaker: input.speaker,
    text: input.text.trim(),
    model: input.model,
    segment_id: input.segment_id ?? null,
    confidence: input.confidence ?? null,
    latency_ms: input.latency_ms ?? null,
    created_at: new Date().toISOString(),
  };
  db.prepare(
    `INSERT INTO turns (id, room_id, speaker, text, model, segment_id, confidence, latency_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    turn.id,
    turn.room_id,
    turn.speaker,
    turn.text,
    turn.model,
    turn.segment_id,
    turn.confidence,
    turn.latency_ms,
    turn.created_at
  );
  return turn;
}

export function upsertIntake(roomId: string, patch: Partial<Omit<IntakeRecord, "room_id" | "updated_at">>): IntakeRecord {
  const db = getDb();
  const existing = db
    .prepare(`SELECT * FROM intake_records WHERE room_id = ?`)
    .get(roomId) as unknown as IntakeRecord | undefined;
  const now = new Date().toISOString();
  const next: IntakeRecord = {
    room_id: roomId,
    chief_complaint: patch.chief_complaint ?? existing?.chief_complaint ?? "",
    symptoms: patch.symptoms ?? existing?.symptoms ?? "",
    duration: patch.duration ?? existing?.duration ?? "",
    allergies: patch.allergies ?? existing?.allergies ?? "",
    medications: patch.medications ?? existing?.medications ?? "",
    pain_level: patch.pain_level ?? existing?.pain_level ?? "",
    care_plan_text: patch.care_plan_text ?? existing?.care_plan_text ?? "",
    updated_at: now,
  };
  db.prepare(
    `INSERT INTO intake_records (room_id, chief_complaint, symptoms, duration, allergies, medications, pain_level, care_plan_text, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(room_id) DO UPDATE SET
       chief_complaint = excluded.chief_complaint,
       symptoms = excluded.symptoms,
       duration = excluded.duration,
       allergies = excluded.allergies,
       medications = excluded.medications,
       pain_level = excluded.pain_level,
       care_plan_text = excluded.care_plan_text,
       updated_at = excluded.updated_at`
  ).run(
    next.room_id,
    next.chief_complaint,
    next.symptoms,
    next.duration,
    next.allergies,
    next.medications,
    next.pain_level,
    next.care_plan_text,
    next.updated_at
  );
  return next;
}

export function saveRecapJob(input: {
  room_id: string;
  generation_id: string;
  status: string;
  summary_text: string;
  avatar: string;
  video_url?: string | null;
}): RecapJobRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = db
    .prepare(`SELECT * FROM recap_jobs WHERE generation_id = ?`)
    .get(input.generation_id) as unknown as RecapJobRecord | undefined;

  if (existing) {
    db.prepare(
      `UPDATE recap_jobs SET status = ?, video_url = COALESCE(?, video_url), updated_at = ? WHERE generation_id = ?`
    ).run(input.status, input.video_url ?? null, now, input.generation_id);
    return {
      ...existing,
      status: input.status,
      video_url: input.video_url ?? existing.video_url,
      updated_at: now,
    };
  }

  const record: RecapJobRecord = {
    id: crypto.randomUUID(),
    room_id: input.room_id,
    generation_id: input.generation_id,
    status: input.status,
    summary_text: input.summary_text,
    avatar: input.avatar,
    video_url: input.video_url ?? null,
    created_at: now,
    updated_at: now,
  };
  db.prepare(
    `INSERT INTO recap_jobs (id, room_id, generation_id, status, summary_text, avatar, video_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    record.id,
    record.room_id,
    record.generation_id,
    record.status,
    record.summary_text,
    record.avatar,
    record.video_url,
    record.created_at,
    record.updated_at
  );
  return record;
}

export function logTelemetry(input: {
  room_id?: string | null;
  event_type: string;
  model?: string | null;
  input_seconds?: number | null;
  latency_ms?: number | null;
}): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO telemetry (id, room_id, event_type, model, input_seconds, latency_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    input.room_id ?? null,
    input.event_type,
    input.model ?? null,
    input.input_seconds ?? null,
    input.latency_ms ?? null,
    new Date().toISOString()
  );
}

export function getDbStats(): { rooms: number; turns: number; recaps: number } {
  const db = getDb();
  const rooms = (db.prepare(`SELECT COUNT(*) as c FROM rooms`).get() as { c: number }).c;
  const turns = (db.prepare(`SELECT COUNT(*) as c FROM turns`).get() as { c: number }).c;
  const recaps = (db.prepare(`SELECT COUNT(*) as c FROM recap_jobs`).get() as { c: number }).c;
  return { rooms, turns, recaps };
}
