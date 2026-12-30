import type { IntakeRecord, TurnRecord } from "./store";

const SYMPTOM_KEYWORDS = [
  "fever", "cough", "headache", "migraine", "chest pain", "sore throat", "nausea",
  "vomiting", "dizzy", "dizziness", "rash", "swelling", "shortness of breath",
  "stomach pain", "back pain", "ear pain", "chills", "fatigue", "infection", "bleeding",
];

const KNOWN_MED_WORDS =
  /(?:mg|milligrams?|mcg|ml|tablet|tablets|pill|pills|capsule|capsules|inhaler|drops|syrup|ibuprofen|amoxicillin|tylenol|acetaminophen|advil|motrin|metformin|lisinopril|albuterol|azithromycin|prednisone|aspirin|benadryl|insulin|antibiotic)/i;

const NEGATION_BEFORE_RE = /\b(?:no|not|never|without|denies|denied|gone|went away|stopped|cleared)\s+(?:\w+\s+){0,3}$/i;
const GREETING_ONLY_RE = /^(?:hi|hello|hey|good morning|good afternoon|good evening|thank you|thanks|ok|okay|yes|no)[.!\s]*$/i;
const CORRECTION_RE = /\b(?:actually|sorry|no wait|not\s+\w+[,\s]+(?:it's|it is|i meant)?)\s*/i;

const ALLERGY_RE = /\b(?:allergic to|allergy to|allergies?(?:\s+is|\s+are|:)?)\s+([a-z0-9\s-]{2,40})/i;
const ASL_ALLERGY_RE = /\b([a-z]{3,24})\s+allergy\b/i;
const NKDA_RE = /\b(?:no known (?:drug )?allergies|no allergies|none)\b/i;
const DURATION_RE = /\b(?:for|since|past|last)?\s*(\d+\s+(?:hour|hours|day|days|week|weeks|month|months)|yesterday|last night|this morning)\b/i;
const PAIN_NUM_RE = /\b(?:pain(?: level| scale)?(?:\s+is|\s+of|\s+at)?\s*)(\d{1,2})(?:\s*(?:out of|\/)\s*10)?\b/i;
const WORD_NUMS: Record<string, string> = {
  one: "1", two: "2", three: "3", four: "4", five: "5",
  six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
};
const PAIN_WORD_RE = /\bpain(?:\s+is|\s+level)?\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b/i;

function isNegated(text: string, matchIndex: number): boolean {
  const prefix = text.slice(Math.max(0, matchIndex - 32), matchIndex);
  return NEGATION_BEFORE_RE.test(prefix);
}

export interface SafetyItem {
  kind: "allergy" | "medication" | "dosage" | "symptom";
  label: string;
  value: string;
}

export function extractSafetyItems(intake: IntakeRecord): SafetyItem[] {
  const items: SafetyItem[] = [];
  if (intake.allergies) {
    items.push({ kind: "allergy", label: "Allergy", value: intake.allergies });
  }
  if (intake.medications) {
    items.push({ kind: "medication", label: "Medication", value: intake.medications });
  }
  if (intake.chief_complaint && /chest pain|shortness of breath|bleeding|fever|pain/i.test(intake.chief_complaint)) {
    items.push({ kind: "symptom", label: "Primary Concern", value: intake.chief_complaint });
  }
  return items;
}

export function extractIntakeFromTurns(
  turns: TurnRecord[],
  current: IntakeRecord
): Partial<Omit<IntakeRecord, "room_id" | "updated_at">> {
  const patientTurns = turns.filter((t) => t.speaker === "patient_asl").map((t) => t.text.trim());
  const clinicianTurns = turns.filter((t) => t.speaker === "clinician_speech").map((t) => t.text.trim());

  const activeSymptoms = new Set<string>();
  let chief_complaint = current.chief_complaint;
  let allergies = current.allergies;
  let duration = current.duration;
  let pain_level = current.pain_level;
  let medications = current.medications;

  for (const raw of patientTurns) {
    const lower = raw.toLowerCase();

    // Skip pure greetings for chief complaint; allow latest substantive turn if unset
    if (!chief_complaint && !GREETING_ONLY_RE.test(raw) && raw.length >= 6) {
      chief_complaint = raw.slice(0, 140);
    }

    // Negation-aware symptom tracking (supports removing a symptom if patient later denies it)
    for (const kw of SYMPTOM_KEYWORDS) {
      const idx = lower.indexOf(kw);
      if (idx !== -1) {
        if (isNegated(lower, idx)) {
          activeSymptoms.delete(kw);
        } else {
          activeSymptoms.add(kw);
        }
      }
    }

    // Allergy extraction with negation & self-correction awareness
    const notAllergicSpecific = /\bnot allergic to\s+([a-z0-9\s-]{2,30})/i.exec(raw);
    if (notAllergicSpecific) {
      const denied = notAllergicSpecific[1].trim().toLowerCase();
      if (allergies.toLowerCase().includes(denied)) {
        allergies = "";
      }
      // Check if a correction follows (e.g. "not allergic to penicillin, sulfa")
      const after = raw.slice(notAllergicSpecific.index + notAllergicSpecific[0].length);
      const corrMatch = after.match(/(?:,|;|but|only|it's|actually)\s*(?:to\s+)?([a-z][a-z0-9-]{2,24})/i);
      if (corrMatch) {
        allergies = corrMatch[1].trim();
      }
    } else if (NKDA_RE.test(raw)) {
      allergies = "No known drug allergies";
    } else {
      const m = raw.match(ALLERGY_RE) || raw.match(ASL_ALLERGY_RE);
      if (m && !isNegated(lower, m.index ?? 0)) {
        const candidate = m[1].trim().replace(/[.,;]+$/, "");
        if (candidate && !/^no\b|^none\b/i.test(candidate)) {
          allergies = candidate;
        }
      }
    }

    // Duration (latest wins so self-corrections update cleanly)
    const durMatch = raw.match(DURATION_RE);
    if (durMatch) {
      duration = durMatch[1].trim();
    }

    // Pain level (supports both "7/10", "7 out of 10", and ASL-gloss "pain 7" / "pain seven")
    const painNum = raw.match(PAIN_NUM_RE);
    if (painNum) {
      const n = Number(painNum[1]);
      if (n >= 0 && n <= 10) pain_level = `${n}/10`;
    } else {
      const painWord = raw.match(PAIN_WORD_RE);
      if (painWord) {
        const mapped = WORD_NUMS[painWord[1].toLowerCase()];
        if (mapped) pain_level = `${mapped}/10`;
      }
    }

    // Medications (strictly requires a real dosage or drug keyword — never "take a seat")
    if (KNOWN_MED_WORDS.test(raw)) {
      const cleaned = raw.replace(CORRECTION_RE, "").trim();
      if (!isNegated(lower, lower.search(KNOWN_MED_WORDS))) {
        medications = cleaned.slice(0, 110);
      }
    }
  }

  // Always refresh care plan when clinician gives new substantive instructions
  let care_plan_text = current.care_plan_text;
  const substantiveClinician = clinicianTurns.filter((t) => !GREETING_ONLY_RE.test(t));
  if (substantiveClinician.length > 0) {
    care_plan_text = buildAfterVisitScript({
      chief_complaint,
      symptoms: Array.from(activeSymptoms).join(", "),
      allergies,
      medications,
      clinicianNotes: substantiveClinician.slice(-3).join(" "),
    });
  }

  return {
    chief_complaint,
    symptoms: Array.from(activeSymptoms).join(", "),
    duration,
    allergies,
    medications,
    pain_level,
    care_plan_text,
  };
}

export function buildAfterVisitScript(input: {
  chief_complaint?: string;
  symptoms?: string;
  allergies?: string;
  medications?: string;
  clinicianNotes?: string;
}): string {
  const parts: string[] = ["Here is your After-Visit Care Summary."];
  if (input.chief_complaint) {
    parts.push(`Today's visit addressed: ${input.chief_complaint}.`);
  }
  if (input.clinicianNotes) {
    parts.push(input.clinicianNotes.trim());
  } else if (input.medications) {
    parts.push(`Medication instructions: ${input.medications}.`);
  }
  if (input.allergies) {
    parts.push(`Recorded allergies: ${input.allergies}.`);
  }
  parts.push(
    "Please confirm any dosage questions with your pharmacist. Return right away if symptoms worsen, fever rises, or breathing becomes difficult."
  );
  return parts.join(" ");
}
