"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Calendar, CheckCircle2, Download, ExternalLink, Pill, Printer, QrCode, Sparkles, Video } from "lucide-react";
import { buildTakeHomeQrUrl, decodePharmacyRx } from "@/lib/rx-decoder";

const RX_PRESETS = [
  {
    label: "Amoxicillin 500mg (PO BID x7d)",
    text: "Amoxicillin 500mg: Take 1 cap PO BID x7d w/ food. Avoid sulfa. Finish all pills even if sore throat feels better.",
  },
  {
    label: "Albuterol Inhaler (Q6H PRN)",
    text: "Albuterol 90mcg inhaler: Take 2 puffs Q6H PRN for shortness of breath. Rinse mouth after use. Seek care if wheezing worsens.",
  },
  {
    label: "Ibuprofen 400mg (TID x5d PC)",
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
      color: { dark: "#161B1A", light: "#FFFFFF" },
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

  return (
    <section className="rx-bridge-card" aria-label="Pharmacy Prescription and Take-Home ASL Pill-Bottle Bridge">
      <div className="rx-bridge-head">
        <div>
          <span className="rx-kicker">
            <Pill size={14} /> PHARMACY &amp; TAKE-HOME ASL BRIDGE · PUBMED 26238125
          </span>
          <h2>Decode Pill-Bottle English into Calendar Dates &amp; Native ASL</h2>
          <p className="rx-sub">
            Built for the 3-minute pharmacy counter and 10 PM at home — after human interpreters leave. Replaces cryptic
            Latin abbreviations with concrete calendar dates, visual schedules, and a scannable ASL QR sticker.
          </p>
        </div>
        <div className="rx-presets" role="group" aria-label="Sample pharmacy prescriptions">
          {RX_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={`rx-preset-btn ${rxInput === preset.text ? "active" : ""}`}
              onClick={() => setRxInput(preset.text)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rx-grid">
        <div className="rx-input-col">
          <label className="rx-label" htmlFor="rx-raw-input">
            Paste pharmacy label or discharge instructions
          </label>
          <textarea
            id="rx-raw-input"
            className="rx-textarea"
            rows={3}
            value={rxInput}
            onChange={(e) => setRxInput(e.target.value)}
            placeholder="e.g. Amoxicillin 500mg: Take 1 cap PO BID x7d w/ food..."
          />

          {decoded.abbreviationsExpanded.length > 0 && (
            <div className="rx-abbrev-strip" aria-label="Decoded medical abbreviations">
              {decoded.abbreviationsExpanded.map((a, idx) => (
                <span key={`${a.code}-${idx}`} className="rx-abbrev-chip">
                  <strong>{a.code}</strong> → {a.meaning}
                </span>
              ))}
            </div>
          )}

          <div className="rx-dates-bar">
            <div className="rx-date-box">
              <Calendar size={16} />
              <div>
                <span className="rx-date-label">
                  {decoded.isPrn ? "AS-NEEDED (PRN) SAFETY SCHEDULE" : "EXACT CALENDAR DATES"}
                </span>
                <strong>
                  {decoded.isPrn
                    ? `${decoded.frequencyLabel} — Use only for symptoms`
                    : `${decoded.startDateLabel} → ${decoded.endDateLabel} (${decoded.durationDays} days)`}
                </strong>
              </div>
            </div>
            <div className="rx-date-meta">
              <span>{decoded.doseInstruction}</span>
              <span>{decoded.frequencyLabel}</span>
              {decoded.foodNote && <span>{decoded.foodNote}</span>}
              {decoded.allergyWarning && (
                <span className="rx-allergy-tag">Avoid: {decoded.allergyWarning}</span>
              )}
            </div>
          </div>

          {decoded.scheduleDays.length > 0 ? (
            <div className="rx-calendar-strip" aria-label="Visual daily medication schedule">
              {decoded.scheduleDays.map((day) => (
                <div key={day.isoDate} className="rx-day-cell">
                  <span className="rx-day-name">{day.dayName}</span>
                  <strong className="rx-day-date">{day.shortLabel}</strong>
                  <div className="rx-slots">
                    {day.slots.map((slot) => (
                      <span key={slot} className="rx-slot-pill">
                        {slot}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rx-prn-note" role="note">
              <strong>PRN (As Needed):</strong> Do not take on a fixed daily timer. Use only when symptoms appear and do not exceed the maximum frequency.
            </div>
          )}

          <div className="rx-actions">
            <button
              type="button"
              className="btn-primary"
              disabled={recapStatus === "queued" || recapStatus === "in_progress"}
              onClick={() => onGenerateAslVideo(decoded.aslScript)}
            >
              <Video size={16} />
              {recapStatus === "queued" || recapStatus === "in_progress"
                ? "Generating 720p ASL Video..."
                : "Generate 720p ASL Pill-Bottle Video"}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onSignLive(decoded.aslScript)}
            >
              <Sparkles size={16} /> Sign Live Now
            </button>
            <button
              type="button"
              className="btn-secondary"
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
              <CheckCircle2 size={16} /> Verify via ASL Teach-Back
            </button>
          </div>
        </div>

        <div className="rx-sticker-col">
          <div className="rx-sticker-card">
            <div className="rx-sticker-top">
              <span className="rx-sticker-badge">
                <QrCode size={14} /> TAKE-HOME ASL BOTTLE STICKER
              </span>
              <strong>{decoded.medicationName}</strong>
              <span className="rx-sticker-dates">
                {decoded.isPrn
                  ? `${decoded.doseInstruction} · ${decoded.frequencyLabel}`
                  : `${decoded.startDateLabel} – ${decoded.endDateLabel} · ${decoded.frequencyLabel}`}
              </span>
              {decoded.allergyWarning ? (
                <span className="rx-allergy-tag" style={{ alignSelf: "flex-start", marginTop: 4 }}>
                  Avoid: {decoded.allergyWarning}
                </span>
              ) : null}
            </div>

            {recapVideoUrl ? (
              <div className="rx-sticker-ready">
                <video
                  className="rx-video-player"
                  src={recapVideoUrl}
                  controls
                  playsInline
                />
                {qrDataUrl && (
                  <div className="rx-qr-row">
                    <img
                      src={qrDataUrl}
                      alt="Scannable QR code for patient's mobile ASL medication card"
                      width={108}
                      height={108}
                      className="rx-qr-img"
                    />
                    <div className="rx-qr-copy">
                      <strong>Scan on patient&apos;s phone</strong>
                      <p>Opens the mobile ASL Medication Card with 720p video, exact dates &amp; warnings — zero app install.</p>
                      <div className="rx-qr-btns">
                        {mobileCardUrl ? (
                          <a href={mobileCardUrl} target="_blank" rel="noreferrer" className="btn-mini">
                            <ExternalLink size={14} /> Mobile Card
                          </a>
                        ) : null}
                        <a href={recapVideoUrl} download="signcare-asl-care-plan.mp4" className="btn-mini">
                          <Download size={14} /> MP4
                        </a>
                        <button type="button" className="btn-mini" onClick={() => window.print()}>
                          <Printer size={14} /> Print Sticker
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="rx-sticker-placeholder">
                <p className="rx-asl-preview-label">ASL-STRUCTURED CARE SCRIPT (READY FOR SLG.3.MD)</p>
                <p className="rx-asl-preview-text">{decoded.aslScript}</p>
                <p className="rx-sticker-hint">
                  Click <strong>Generate 720p ASL Pill-Bottle Video</strong> to render a real Sign-Speak ASL video and
                  mint a scannable QR sticker for the medication bag.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
