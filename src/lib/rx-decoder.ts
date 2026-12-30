export interface ScheduleDay {
  isoDate: string;
  shortLabel: string;
  dayName: string;
  slots: Array<"Morning" | "Midday" | "Evening" | "Bedtime">;
}

export interface DecodedRx {
  rawText: string;
  plainEnglish: string;
  medicationName: string;
  doseInstruction: string;
  frequencyLabel: string;
  foodNote: string;
  isPrn: boolean;
  durationDays: number | null;
  startDateLabel: string;
  endDateLabel: string;
  allergyWarning: string;
  scheduleDays: ScheduleDay[];
  aslScript: string;
  abbreviationsExpanded: Array<{ code: string; meaning: string }>;
}

const ABBREV_MAP: Array<{ pattern: RegExp; code: string; meaning: string }> = [
  { pattern: /\bPO\b/gi, code: "PO", meaning: "by mouth" },
  { pattern: /\bBID\b/gi, code: "BID", meaning: "2 times a day (Morning and Evening)" },
  { pattern: /\bTID\b/gi, code: "TID", meaning: "3 times a day (Morning, Midday, Evening)" },
  { pattern: /\bQID\b/gi, code: "QID", meaning: "4 times a day" },
  { pattern: /\bQD\b|\bQ24H\b/gi, code: "QD", meaning: "once a day" },
  { pattern: /\bQ12H\b/gi, code: "Q12H", meaning: "every 12 hours" },
  { pattern: /\bQ8H\b/gi, code: "Q8H", meaning: "every 8 hours" },
  { pattern: /\bQ6H\b/gi, code: "Q6H", meaning: "every 6 hours" },
  { pattern: /\bQ4H\b/gi, code: "Q4H", meaning: "every 4 hours" },
  { pattern: /\bPRN\b/gi, code: "PRN", meaning: "only when needed" },
  { pattern: /\bHS\b|\bQHS\b/gi, code: "HS", meaning: "at bedtime" },
  { pattern: /\bAC\b/gi, code: "AC", meaning: "before meals" },
  { pattern: /\bPC\b/gi, code: "PC", meaning: "after meals" },
  { pattern: /(?:s̄|\bw\/o\b|w\/o)/gi, code: "w/o", meaning: "without" },
  { pattern: /(?:c̄|\bw\/|w\/)/gi, code: "w/", meaning: "with" },
  { pattern: /\btabs\b/gi, code: "tabs", meaning: "tablets" },
  { pattern: /\btab\b/gi, code: "tab", meaning: "tablet" },
  { pattern: /\bcaps\b/gi, code: "caps", meaning: "capsules" },
  { pattern: /\bcap\b/gi, code: "cap", meaning: "capsule" },
  { pattern: /\bx(\d+)d\b/gi, code: "xNd", meaning: "for $1 days" },
];

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatCalendarDate(d: Date): string {
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function decodePharmacyRx(rawInput: string, now: Date = new Date()): DecodedRx {
  const rawText = rawInput.trim();
  const expanded: Array<{ code: string; meaning: string }> = [];
  let plain = rawText;

  for (const rule of ABBREV_MAP) {
    if (rule.pattern.test(plain)) {
      rule.pattern.lastIndex = 0;
      if (rule.code === "xNd") {
        const m = /\bx(\d+)d\b/i.exec(plain);
        if (m) {
          expanded.push({ code: m[0], meaning: `for ${m[1]} days` });
        }
      } else {
        expanded.push({ code: rule.code, meaning: rule.meaning });
      }
      plain = plain.replace(rule.pattern, rule.meaning);
    }
  }

  plain = plain.replace(/\s{2,}/g, " ").trim();

  const isPrn = /\bPRN\b|\bonly when needed\b|\bas needed\b/i.test(plain);

  // Extract medication name + strength (e.g., "Amoxicillin 500mg")
  const medMatch = rawText.match(
    /\b([A-Z][a-z]{3,24}(?:\s+[A-Z][a-z]{2,16})?)\s+(\d+(?:\.\d+)?\s*(?:mg|mcg|ml|g|units?))\b/i
  );
  const medicationName = medMatch ? `${medMatch[1]} ${medMatch[2]}` : "Prescribed Medication";

  // Extract dose amount
  const doseMatch = plain.match(/\btake\s+(\d+(?:\.\d+)?\s+(?:tablet|capsule|pill|puff|drop|ml|teaspoon)s?)/i);
  const doseInstruction = doseMatch ? `Take ${doseMatch[1]}` : "Follow exact printed dose";

  // Determine daily slots & frequency
  let slots: Array<"Morning" | "Midday" | "Evening" | "Bedtime"> = ["Morning"];
  let frequencyLabel = "Once daily";
  if (/\bevery 4 hours\b/i.test(plain)) {
    slots = ["Morning", "Midday", "Evening", "Bedtime"];
    frequencyLabel = isPrn ? "Up to every 4 hours as needed" : "Every 4 hours";
  } else if (/\b4 times a day\b|\bevery 6 hours\b/i.test(plain)) {
    slots = ["Morning", "Midday", "Evening", "Bedtime"];
    frequencyLabel = isPrn ? "Up to every 6 hours as needed" : "4 times a day";
  } else if (/\b3 times a day\b|\bevery 8 hours\b/i.test(plain)) {
    slots = ["Morning", "Midday", "Evening"];
    frequencyLabel = isPrn ? "Up to every 8 hours as needed" : "3 times a day";
  } else if (/\b2 times a day\b|\btwice\b|\bevery 12 hours\b|\bmorning and evening\b/i.test(plain)) {
    slots = ["Morning", "Evening"];
    frequencyLabel = isPrn ? "Up to every 12 hours as needed" : "Morning and Evening";
  } else if (/\bat bedtime\b/i.test(plain)) {
    slots = ["Bedtime"];
    frequencyLabel = isPrn ? "At bedtime as needed" : "At bedtime";
  } else if (isPrn) {
    frequencyLabel = "Only when needed";
  }

  // Extract food guidance
  let foodNote = "";
  if (/with food|after meals|do not take on empty stomach/i.test(plain)) foodNote = "Take with food";
  else if (/empty stomach|before meals|without food/i.test(plain)) foodNote = "Take on an empty stomach";

  // Extract allergy warning
  const allergyMatch = plain.match(/\b(?:avoid|allergic to|allergy:?\s*)\s*([a-z0-9\s-]{3,28})/i);
  const allergyWarning = allergyMatch ? allergyMatch[1].trim().replace(/[.,;]+$/, "") : "";

  // Extract duration in days & convert to concrete calendar dates (PubMed 26238125)
  const durMatch = plain.match(/\bfor\s+(\d{1,2})\s+days?\b/i);
  const durationDays = durMatch
    ? Math.min(Math.max(Number(durMatch[1]), 1), 14)
    : isPrn
      ? null
      : 7;

  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startDateLabel = formatCalendarDate(start);

  const scheduleDays: ScheduleDay[] = [];
  let endDateLabel = "As needed (PRN)";

  if (durationDays !== null) {
    const end = new Date(start);
    end.setDate(start.getDate() + durationDays - 1);
    endDateLabel = formatCalendarDate(end);

    if (!isPrn) {
      for (let i = 0; i < Math.min(durationDays, 7); i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        scheduleDays.push({
          isoDate: d.toISOString().slice(0, 10),
          shortLabel: formatCalendarDate(d),
          dayName: SHORT_DAYS[d.getDay()],
          slots,
        });
      }
    }
  }

  // Build ASL-friendly emphatic care script (clinically safe for both fixed-course & PRN)
  const scriptParts: string[] = [
    `Important medication instructions for ${medicationName}.`,
    `${doseInstruction}, ${frequencyLabel.toLowerCase()}.`,
  ];
  if (foodNote) {
    scriptParts.push(`${foodNote}.`);
  }
  if (isPrn) {
    scriptParts.push(
      `Use only when needed for symptoms. Do not exceed the maximum dose.`
    );
  } else {
    scriptParts.push(
      `Start today, ${startDateLabel}. Finish on ${endDateLabel}. Do not stop early even if you feel better.`
    );
  }
  if (allergyWarning) {
    scriptParts.push(`Safety warning: Avoid ${allergyWarning}.`);
  }
  scriptParts.push(
    isPrn
      ? `Again: ${medicationName}, ${frequencyLabel.toLowerCase()}. Seek medical care right away if breathing gets worse or symptoms do not improve.`
      : `Again: ${medicationName}, ${frequencyLabel.toLowerCase()}, from ${startDateLabel} to ${endDateLabel}. Contact your pharmacist or doctor if a rash, swelling, or fever gets worse.`
  );

  return {
    rawText,
    plainEnglish: plain,
    medicationName,
    doseInstruction,
    frequencyLabel,
    foodNote,
    isPrn,
    durationDays,
    startDateLabel,
    endDateLabel,
    allergyWarning,
    scheduleDays,
    aslScript: scriptParts.join(" "),
    abbreviationsExpanded: expanded,
  };
}

export function buildTakeHomeQrUrl(origin: string, decoded: DecodedRx, videoUrl: string): string {
  const params = new URLSearchParams();
  params.set("m", decoded.medicationName);
  params.set("dose", decoded.doseInstruction);
  params.set("freq", decoded.frequencyLabel);
  params.set("start", decoded.startDateLabel);
  params.set("end", decoded.endDateLabel);
  if (decoded.foodNote) params.set("food", decoded.foodNote);
  if (decoded.allergyWarning) params.set("allergy", decoded.allergyWarning);
  if (decoded.isPrn) params.set("prn", "1");
  params.set("v", videoUrl);
  return `${origin}/rx?${params.toString()}`;
}
