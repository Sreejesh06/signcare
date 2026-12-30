"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Calendar, CheckCircle2, Download, ExternalLink, Pill, Printer, QrCode, ShieldAlert, Sparkles, Video } from "lucide-react";
import { buildTakeHomeQrUrl, decodePharmacyRx } from "@/lib/rx-decoder";

const RX_PRESETS = [
  {
    label: "Amoxicillin 500mg (PO BID x7d)",
    short: "Amoxicillin 500mg",
    tag: "Antibiotic · 7d",
    text: "Amoxicillin 500mg: Take 1 cap PO BID x7d w/ food. Avoid sulfa. Finish all pills even if sore throat feels better.",
  },
  {
    label: "Albuterol Inhaler (Q6H PRN)",
    short: "Albuterol Inhaler",
    tag: "Rescue · PRN",
    text: "Albuterol 90mcg inhaler: Take 2 puffs Q6H PRN for shortness of breath. Rinse mouth after use. Seek care if wheezing worsens.",
  },
  {
    label: "Ibuprofen 400mg (TID x5d PC)",
    short: "Ibuprofen 400mg",
    tag: "Pain · 5d",
    text: "Ibuprofen 400mg: Take 1 tab PO TID x5d PC w/ food for pain. Do not take on empty stomach.",
  },
];

interface RxPillBottleCardProps {
  initialScript?: string;
  recapVideoUrl: string | null;
  recapStatus: string | null;
  onGenerateAslVideo: (aslScript: string) => void;
  onSignLive: (text: string) => void;
  onTriggerTeachBack: (label: string, value: string, allergy?: string) => void;
}

const SLOT_SHORT: Record<string, string> = {
  Morning: "AM",
  Midday: "Noon",
  Evening: "PM",
  Bedtime: "Night",
};

export function RxPillBottleCard({
  recapVideoUrl,
  recapStatus,
  onGenerateAslVideo,
  onSignLive,
  onTriggerTeachBack,
}: RxPillBottleCardProps) {
  const [rxInput, setRxInput] = useState(RX_PRESETS[0].text);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [mobileCardUrl, setMobileCardUrl] = useState<string | null>(null);
  const [showFullScript, setShowFullScript] = useState(false);

  const decoded = useMemo(() => decodePharmacyRx(rxInput), [rxInput]);

  useEffect(() => {
    let active = true;
    if (!recapVideoUrl) {
      setQrDataUrl(null);
      setMobileCardUrl(null);
      return;
    }
    const origin = typeof window !== "undefined" ? window.location.origin : "https://signcare-henna.vercel.app";
    const cardUrl = buildTakeHomeQrUrl(origin, decoded, recapVideoUrl);
    setMobileCardUrl(cardUrl);

    QRCode.toDataURL(cardUrl, {
      width: 180,
      margin: 1,
      color: { dark: "#141413", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [recapVideoUrl, decoded]);

  const busy = recapStatus === "queued" || recapStatus === "in_progress";

  return (
    <section className="rx-studio" aria-label="Pharmacy Prescription and Take-Home ASL Pill-Bottle Studio">
      {/* Clean Single Header + High-Contrast Sample Presets */}
      <div className="rx-studio-head">
        <div>
          <span className="rx-studio-kicker">
            <Pill size={13} aria-hidden="true" /> PHARMACY COUNTER &amp; TAKE-HOME QR STUDIO
          </span>
          <h1 className="rx-studio-title">Decode pill-bottle English into calendar dates &amp; ASL</h1>
          <p className="rx-studio-sub">
            Paste any prescription label to expand Latin codes, verify dosage via ASL Teach-Back, and print a scannable
            720p ASL QR sticker.
          </p>
        </div>

        <div className="rx-studio-presets" role="group" aria-label="Sample pharmacy prescriptions">
          {RX_PRESETS.map((preset) => {
            const isActive = rxInput === preset.text;
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={isActive}
                className={`rx-studio-preset ${isActive ? "is-active" : ""}`}
                onClick={() => setRxInput(preset.text)}
              >
                <span className="rx-studio-preset-name">{preset.short}</span>
                <span className="rx-studio-preset-tag">{preset.tag}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Studio Grid */}
      <div className="rx-studio-grid">
        {/* LEFT WORKBENCH: Guided 1 -> 2 -> 3 Flow */}
        <div className="rx-studio-workbench">
          {/* Step 1: Prescription Input + Inline Decoded Latin Chips */}
          <div className="rx-step-box">
            <div className="rx-step-head">
              <span className="rx-step-badge">1</span>
              <label className="rx-step-title" htmlFor="rx-raw-input">
                Pharmacy label or discharge instructions
              </label>
            </div>
            <textarea
              id="rx-raw-input"
              className="rx-studio-textarea"
              rows={2}
              value={rxInput}
              onChange={(e) => setRxInput(e.target.value)}
              placeholder="e.g. Amoxicillin 500mg: Take 1 cap PO BID x7d w/ food..."
            />
            {decoded.abbreviationsExpanded.length > 0 && (
              <div className="rx-chip-row" aria-label="Decoded Latin abbreviations">
                {decoded.abbreviationsExpanded.map((a, idx) => (
                  <span key={`${a.code}-${idx}`} className="rx-chip">
                    <strong>{a.code}</strong> → {a.meaning}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Summary Facts + True 7-Column Single-Row Schedule */}
          <div className="rx-step-box">
            <div className="rx-step-head">
              <span className="rx-step-badge">2</span>
              <span className="rx-step-title">
                {decoded.isPrn ? "As-needed (PRN) safety schedule" : "Exact calendar schedule"}
              </span>
              <span className="rx-step-dates-pill">
                <Calendar size={13} aria-hidden="true" />
                {decoded.isPrn
                  ? "Use only for symptoms"
                  : `${decoded.startDateLabel} → ${decoded.endDateLabel} (${decoded.durationDays}d)`}
              </span>
            </div>

            <div className="rx-facts-row">
              <span className="rx-fact">{decoded.doseInstruction}</span>
              <span className="rx-fact">{decoded.frequencyLabel}</span>
              {decoded.foodNote && <span className="rx-fact">{decoded.foodNote}</span>}
              {decoded.allergyWarning && (
                <span className="rx-fact rx-fact--alert">
                  <ShieldAlert size={13} aria-hidden="true" /> Avoid: {decoded.allergyWarning}
                </span>
              )}
            </div>

            {decoded.scheduleDays.length > 0 ? (
              <div
                className="rx-week-grid"
                style={{ gridTemplateColumns: `repeat(${decoded.scheduleDays.length}, minmax(0, 1fr))` }}
                aria-label="Visual daily medication schedule"
              >
                {decoded.scheduleDays.map((day) => (
                  <div key={day.isoDate} className="rx-week-cell">
                    <span className="rx-week-dow">{day.dayName}</span>
                    <strong className="rx-week-date">{day.shortLabel}</strong>
                    <div className="rx-week-slots">
                      {day.slots.map((slot) => (
                        <span key={slot} className="rx-week-slot">
                          {SLOT_SHORT[slot] || slot}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rx-prn-note" role="note">
                <strong>PRN (As Needed):</strong> Do not take on a fixed daily timer. Use only when symptoms appear and
                do not exceed the maximum frequency.
              </div>
            )}
          </div>

          {/* Step 3: Clear Action Bar (Always Above the Fold) */}
          <div className="rx-action-bar">
            <button
              type="button"
              className="btn-obsidian btn-obsidian--lg"
              disabled={busy}
              onClick={() => onGenerateAslVideo(decoded.aslScript)}
            >
              <Video size={16} aria-hidden="true" />
              {busy ? "Rendering 720p ASL Video..." : "Generate 720p ASL Video & QR"}
            </button>
            <button
              type="button"
              className="btn-outline-pill"
              onClick={() =>
                onTriggerTeachBack(
                  decoded.medicationName,
                  decoded.isPrn
                    ? `${decoded.doseInstruction}, ${decoded.frequencyLabel}`
                    : `${decoded.doseInstruction}, ${decoded.frequencyLabel} (${decoded.startDateLabel} to ${decoded.endDateLabel})`,
                  decoded.allergyWarning || undefined
                )
              }
            >
              <CheckCircle2 size={15} aria-hidden="true" style={{ marginRight: 6 }} />
              Verify via ASL Teach-Back
            </button>
            <button
              type="button"
              className="btn-outline-pill"
              onClick={() => onSignLive(decoded.aslScript)}
            >
              <Sparkles size={15} aria-hidden="true" style={{ marginRight: 6 }} />
              Sign Live
            </button>
          </div>
        </div>

        {/* RIGHT PREVIEW: Tactile Take-Home Pill-Bottle Sticker */}
        <aside className="rx-studio-preview" aria-label="Take-home ASL bottle sticker preview">
          <div className="rx-sticker-card rx-studio-sticker">
            <div className="rx-sticker-head">
              <span className="rx-sticker-tag">
                <QrCode size={13} aria-hidden="true" /> TAKE-HOME ASL BOTTLE STICKER
              </span>
              <h2 className="rx-sticker-med">{decoded.medicationName}</h2>
              <p className="rx-sticker-sub">
                {decoded.isPrn
                  ? `${decoded.doseInstruction} · ${decoded.frequencyLabel}`
                  : `${decoded.startDateLabel} – ${decoded.endDateLabel} · ${decoded.frequencyLabel}`}
              </p>
              {decoded.allergyWarning ? (
                <div className="rx-sticker-alert">
                  <ShieldAlert size={14} aria-hidden="true" /> Avoid: {decoded.allergyWarning}
                </div>
              ) : null}
            </div>

            {recapVideoUrl ? (
              <div className="rx-sticker-ready">
                <video className="rx-video-player" src={recapVideoUrl} controls playsInline />
                {qrDataUrl && (
                  <div className="rx-qr-row">
                    <img
                      src={qrDataUrl}
                      alt="Scannable QR code for patient's mobile ASL medication card"
                      width={104}
                      height={104}
                      className="rx-qr-img"
                    />
                    <div className="rx-qr-copy">
                      <strong>Scan on patient&apos;s phone</strong>
                      <p>Opens the stateless /rx mobile ASL card — zero app install.</p>
                      <div className="rx-qr-btns">
                        {mobileCardUrl ? (
                          <a href={mobileCardUrl} target="_blank" rel="noreferrer" className="btn-mini">
                            <ExternalLink size={13} /> Mobile Card
                          </a>
                        ) : null}
                        <a href={recapVideoUrl} download="signcare-asl-care-plan.mp4" className="btn-mini">
                          <Download size={13} /> MP4
                        </a>
                        <button type="button" className="btn-mini" onClick={() => window.print()}>
                          <Printer size={13} /> Print
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rx-sticker-empty">
                <div className="rx-sticker-empty-row">
                  <div className="rx-sticker-qr-ghost" aria-hidden="true">
                    <QrCode size={42} strokeWidth={1.5} />
                  </div>
                  <div>
                    <strong>Ready to mint 720p ASL QR</strong>
                    <p>
                      Generates a Sign-Speak <code>slg.3.md</code> video and printable bottle sticker for 10 PM replay.
                    </p>
                  </div>
                </div>

                <div className="rx-script-preview">
                  <div className="rx-script-preview-head">
                    <span>ASL CARE SCRIPT</span>
                    <button
                      type="button"
                      className="rx-script-toggle"
                      onClick={() => setShowFullScript((v) => !v)}
                    >
                      {showFullScript ? "Hide full" : "Expand"}
                    </button>
                  </div>
                  <p className={`rx-script-text ${showFullScript ? "is-expanded" : ""}`}>{decoded.aslScript}</p>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
