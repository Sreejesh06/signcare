import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "SignCare — Your Take-Home ASL Medication Card",
  description: "Mobile-first native ASL medication instructions, exact calendar dates, and allergy safety warnings.",
};

function isSafeHttpsUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export default async function TakeHomeRxPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? sp[k] : "");

  const med = pick("m") || "Prescribed Medication";
  const dose = pick("dose") || "Follow printed pharmacy dose";
  const freq = pick("freq") || "As directed";
  const start = pick("start");
  const end = pick("end");
  const food = pick("food");
  const allergy = pick("allergy");
  const isPrn = pick("prn") === "1";
  const rawVideo = pick("v");
  const videoUrl = isSafeHttpsUrl(rawVideo) ? rawVideo : null;

  return (
    <main className="rx-mobile-shell">
      <header className="rx-mobile-header">
        <div className="brand-row">
          <img src="/signcare-logo.svg" alt="SignCare" width={34} height={34} />
          <div>
            <div className="rx-mobile-brand">SignCare</div>
            <div className="rx-mobile-sub">Take-Home ASL Medication Card</div>
          </div>
        </div>
        <Link href="/app" className="btn btn--sm" style={{ textDecoration: "none" }}>
          Live Consult
        </Link>
      </header>

      <section className="rx-mobile-card" aria-label="Medication instructions in ASL">
        <div className="rx-mobile-med-head">
          <span className="rx-mobile-kicker">
            {isPrn ? "AS NEEDED (PRN)" : "EXACT CALENDAR SCHEDULE"}
          </span>
          <h1 className="rx-mobile-title">{med}</h1>
          <p className="rx-mobile-dates">
            {isPrn
              ? `${dose} · ${freq}`
              : `${start}${end ? ` → ${end}` : ""} · ${freq}`}
          </p>
        </div>

        {allergy ? (
          <div className="rx-mobile-alert" role="alert">
            <strong>Safety Warning:</strong> Avoid {allergy}
          </div>
        ) : null}

        {videoUrl ? (
          <div className="rx-mobile-video-wrap">
            <video
              src={videoUrl}
              controls
              playsInline
              preload="metadata"
              className="rx-mobile-video"
            />
            <div className="rx-mobile-actions">
              <a
                href={videoUrl}
                download="signcare-asl-medication.mp4"
                className="btn btn--primary"
                style={{ textDecoration: "none", flex: 1 }}
              >
                Save ASL Video (MP4)
              </a>
            </div>
          </div>
        ) : (
          <div className="rx-mobile-empty">
            No ASL video link was attached to this card. Open SignCare to generate a fresh 720p ASL video.
          </div>
        )}

        <div className="rx-mobile-details">
          <div className="summary-row">
            <span className="summary-label">Dose</span>
            <span>{dose}</span>
          </div>
          <div className="summary-row">
            <span className="summary-label">Schedule</span>
            <span>{freq}</span>
          </div>
          {!isPrn && start && end ? (
            <div className="summary-row">
              <span className="summary-label">Dates</span>
              <span>{start} to {end}</span>
            </div>
          ) : null}
          {food ? (
            <div className="summary-row">
              <span className="summary-label">Food</span>
              <span>{food}</span>
            </div>
          ) : null}
        </div>

        <p className="rx-mobile-foot">
          Questions about your medication? Contact your pharmacist or open a live SignCare consultation. For medical emergencies, call 911 or use Video Relay Service (VRS).
        </p>
      </section>
    </main>
  );
}
