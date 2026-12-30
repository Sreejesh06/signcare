"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, CheckCircle2, QrCode, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { decodePharmacyRx } from "@/lib/rx-decoder";

const PREVIEW_PRESETS = [
  {
    id: "amox",
    label: "Amoxicillin 500mg",
    raw: "Amoxicillin 500mg: Take 1 cap PO BID x7d w/ food. Avoid sulfa. Finish all pills even if sore throat feels better.",
  },
  {
    id: "albuterol",
    label: "Albuterol Inhaler (PRN)",
    raw: "Albuterol 90mcg inhaler: Take 2 puffs Q6H PRN for shortness of breath. Rinse mouth after use.",
  },
  {
    id: "ibuprofen",
    label: "Ibuprofen 400mg",
    raw: "Ibuprofen 400mg: Take 1 tab PO TID x5d PC w/ food for pain. Do not take on empty stomach.",
  },
];

function handleCardMouseMove(e: React.MouseEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
}

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const rxCleanRef = useRef<HTMLDivElement | null>(null);
  const [selectedPreset, setSelectedPreset] = useState(PREVIEW_PRESETS[0]);
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const decoded = useMemo(() => decodePharmacyRx(selectedPreset.raw), [selectedPreset]);

  // Micro-morph when switching sample prescriptions
  useEffect(() => {
    setActiveCode(null);
    if (!rxCleanRef.current) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      rxCleanRef.current,
      { y: 6, opacity: 0.72, scale: 0.992 },
      { y: 0, opacity: 1, scale: 1, duration: 0.34, ease: "power2.out", clearProps: "transform" }
    );
  }, [selectedPreset]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      // 1. Hairline top scroll-progress filament
      gsap.to(".scroll-progress-bar", {
        scaleX: 1,
        ease: "none",
        scrollTrigger: {
          trigger: rootRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.2,
        },
      });

      // 2. Hero entrance (subtle y-lift, full contrast)
      gsap.fromTo(
        ".gsap-hero",
        { y: 18, opacity: 0.88 },
        { y: 0, opacity: 1, duration: 0.65, stagger: 0.08, ease: "power3.out", clearProps: "all" }
      );

      // 3. Staggered scroll reveals per band (never hides content before scrollTrigger fires)
      gsap.utils.toArray<HTMLElement>(".gsap-band").forEach((band) => {
        const items = band.querySelectorAll(".gsap-item");
        if (!items.length) return;
        gsap.from(items, {
          y: 26,
          opacity: 0,
          duration: 0.7,
          stagger: 0.09,
          ease: "power3.out",
          immediateRender: false,
          clearProps: "all",
          scrollTrigger: {
            trigger: band,
            start: "top 92%",
            once: true,
          },
        });
      });

      // 4. Tabular metric count-up when metrics band scrolls into view
      gsap.utils.toArray<HTMLElement>(".metric-count").forEach((el) => {
        const target = Number(el.dataset.target || "0");
        const decimals = Number(el.dataset.decimals || "0");
        const suffix = el.dataset.suffix || "";
        const obj = { val: 0 };
        gsap.to(obj, {
          val: target,
          duration: 1.05,
          ease: "power2.out",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            once: true,
          },
          onUpdate: () => {
            el.textContent = `${obj.val.toFixed(decimals)}${suffix}`;
          },
        });
      });

      ScrollTrigger.refresh();
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="editorial-root">
      {/* Hairline GSAP Scroll-Progress Filament */}
      <div className="scroll-progress-bar" aria-hidden="true" />

      {/* 1. SUNLIT PAINTERLY HORIZON HERO */}
      <section className="hero-horizon" aria-label="SignCare overview">
        <header className="hero-nav">
          <Link href="/" className="brand-row" style={{ textDecoration: "none", color: "inherit" }}>
            <img src="/signcare-logo.svg" alt="SignCare logo" width={30} height={30} className="brand-logo" />
            <span className="hero-brand-name">SIGNCARE</span>
          </Link>
          <nav className="hero-nav-links" aria-label="Primary navigation">
            <a href="#the-gap">The Gap</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#use-cases">Use Cases</a>
            <a href="#safeguards">Safeguards</a>
          </nav>
          <div className="hero-nav-actions">
            <Link href="/app#rx-bridge" className="btn-ghost-nav" style={{ textDecoration: "none" }}>
              Rx Decoder
            </Link>
            <Link href="/app" className="btn-obsidian btn-arrow-hover">
              Open Live Room <ArrowRight size={14} className="arrow-icon" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <div className="hero-center">
          <h1 className="hero-headline gsap-hero">
            The new standard
            <br />
            in pharmacy ASL
          </h1>
          <p className="hero-subhead gsap-hero">
            Nobody books an ASL interpreter for a three-minute pharmacy pickup — and no interpreter is standing in your
            kitchen at 10 PM. SignCare turns cryptic pill bottles into exact calendar dates, live ASL Teach-Back, and
            scannable 720p native ASL videos.
          </p>
          <div className="hero-cta-row gsap-hero">
            <Link href="/app" className="btn-obsidian btn-obsidian--lg btn-arrow-hover">
              Start Live Consult <ArrowRight size={16} className="arrow-icon" aria-hidden="true" />
            </Link>
            <Link href="/app#rx-bridge" className="btn-outline-pill">
              Try Pharmacy Rx Bridge
            </Link>
          </div>
        </div>
      </section>

      {/* 2. MONOCHROME EVIDENCE & STANDARDS STRIP */}
      <section className="trust-strip gsap-band" aria-label="Clinical evidence and accessibility standards">
        <p className="trust-caption gsap-item">
          Grounded in peer-reviewed Deaf medication safety research &amp; accessibility standards
        </p>
        <div className="trust-logos gsap-item">
          <span>PMC10703513</span>
          <span>PUBMED 26238125</span>
          <span>ACM CHI 2025</span>
          <span>NAD JULY 2026</span>
          <span>ADA §1557</span>
          <span>SIGN-SPEAK IRIS 5</span>
        </div>
      </section>

      {/* 3. HAIRLINE-DIVIDED EDITORIAL METRICS WITH TABULAR COUNT-UP */}
      <section className="editorial-metrics gsap-band" aria-label="Verified clinical statistics">
        <div className="metric-col gsap-item">
          <div className="metric-val metric-count" data-target="12" data-decimals="0" data-suffix="%">12%</div>
          <div className="metric-label">
            of Deaf ASL pharmacy patients actively take prescriptions without understanding them (PMC10703513)
          </div>
        </div>
        <div className="metric-col gsap-item">
          <div className="metric-val metric-count" data-target="3.7" data-decimals="1" data-suffix="×">3.7×</div>
          <div className="metric-label">
            greater odds of inadequate health literacy vs. hearing peers due to dense English paperwork (PMC13329732)
          </div>
        </div>
        <div className="metric-col gsap-item">
          <div className="metric-val metric-count" data-target="88.9" data-decimals="1" data-suffix="%">88.9%</div>
          <div className="metric-label">
            of D/HH participants preferred bi-directional AI over typing back and forth (Sign-Speak ACM CHI 2025)
          </div>
        </div>
      </section>

      {/* 4. THE PROBLEM STORY + INTERACTIVE BEFORE/AFTER RX PREVIEW */}
      <section id="the-gap" className="landing-section gsap-band" aria-label="The medication safety gap">
        <div className="landing-split">
          <div className="landing-copy gsap-item">
            <span className="landing-kicker">THE SILENT &ldquo;DEAF NOD&rdquo;</span>
            <h2 className="section-editorial-title">
              Ten at night. One orange bottle. Zero clarity.
            </h2>
            <p className="landing-prose">
              At the pharmacy counter, a line forms behind you. The pharmacist speaks quickly through a mask or plexiglass
              and hands over a paper leaflet packed with Latin shorthand: <code>PO BID x7d w/ food</code>. So you smile,
              nod, and walk out — because nobody books a certified ASL interpreter for a three-minute pickup.
            </p>
            <p className="landing-prose">
              Research in Deaf care centers (<strong>PubMed 26238125</strong>) found that abstract durations and English
              abbreviations drive preventable dosing errors. Patients don&apos;t need another English paragraph — they
              need <strong>concrete calendar dates</strong>, an <strong>explicit ASL Teach-Back check</strong>, and a
              native ASL video waiting right on the bottle at 10 PM.
            </p>
            <div style={{ marginTop: 24 }}>
              <Link href="/app#rx-bridge" className="btn-obsidian btn-arrow-hover">
                Open Full Rx Decoder &amp; QR Printer <ArrowRight size={15} className="arrow-icon" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="rx-preview-card interactive-sheen gsap-item" onMouseMove={handleCardMouseMove}>
            <div className="rx-preview-tabs" role="tablist" aria-label="Sample prescriptions">
              {PREVIEW_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedPreset.id === p.id}
                  className={`rx-preview-tab ${selectedPreset.id === p.id ? "active" : ""}`}
                  onClick={() => setSelectedPreset(p)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="rx-preview-block">
              <span className="rx-preview-label">BEFORE — CRYPTIC BOTTLE LABEL</span>
              <p className="rx-preview-raw">{selectedPreset.raw}</p>
              {decoded.abbreviationsExpanded.length > 0 ? (
                <div className="rx-code-chips" role="group" aria-label="Tap any Latin code to inspect">
                  {decoded.abbreviationsExpanded.map((a, idx) => {
                    const isOpen = activeCode === `${a.code}-${idx}`;
                    return (
                      <button
                        key={`${a.code}-${idx}`}
                        type="button"
                        className={`rx-code-chip ${isOpen ? "is-open" : ""}`}
                        onClick={() => setActiveCode(isOpen ? null : `${a.code}-${idx}`)}
                      >
                        <strong>{a.code}</strong>
                        <span> → {a.meaning}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <div className="rx-preview-arrow" aria-hidden="true">↓ Decoded instantly by SignCare</div>

            <div ref={rxCleanRef} className="rx-preview-block rx-preview-block--clean">
              <span className="rx-preview-label rx-preview-label--teal">AFTER — CALENDAR DATES &amp; ASL SCRIPT</span>
              <div className="rx-preview-med">{decoded.medicationName}</div>
              <div className="rx-preview-meta">
                <span>{decoded.doseInstruction}</span>
                <span>{decoded.frequencyLabel}</span>
                <span>
                  {decoded.isPrn ? "As needed (PRN)" : `${decoded.startDateLabel} → ${decoded.endDateLabel}`}
                </span>
                {decoded.foodNote ? <span>{decoded.foodNote}</span> : null}
                {decoded.allergyWarning ? (
                  <span className="rx-preview-alert">Avoid: {decoded.allergyWarning}</span>
                ) : null}
              </div>
              <p className="rx-preview-asl">&ldquo;{decoded.aslScript}&rdquo;</p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. HOW SIGNCARE WORKS — 3 EDITORIAL STEPS */}
      <section id="how-it-works" className="landing-section landing-section--bordered gsap-band" aria-label="How SignCare works">
        <div className="landing-section-head gsap-item">
          <span className="landing-kicker">THREE MOMENTS. ONE CONTINUOUS BRIDGE.</span>
          <h2 className="section-editorial-title">Designed for safety. Built for home.</h2>
          <p className="section-editorial-sub">
            From a 104ms bi-directional Sign-Speak IRIS 5 counter room to a printable pill-bottle QR sticker that works
            days later without an app.
          </p>
        </div>

        <div className="steps-grid">
          <article className="step-card gsap-item">
            <span className="step-num">01</span>
            <h3>Hands-free counter consult</h3>
            <p>
              Launch a live Sign-Speak IRIS 5 WebRTC room in <strong>104ms</strong>. Patients sign naturally with{" "}
              <code>slr-continuous</code> and <code>sign-activity-detection</code> while pharmacists speak or type and
              see a <strong>60fps WebGL transparent ASL signer</strong> — protected by a half-duplex echo guard so clinic
              speakers never loop.
            </p>
          </article>

          <article className="step-card gsap-item">
            <span className="step-num">02</span>
            <h3>Explicit ASL Teach-Back</h3>
            <p>
              Before any medication is handed over, SignCare surfaces extracted allergies, dosages, and exact calendar
              dates in a high-contrast confirmation card. Patients sign back to confirm or correct — catching a sulfa
              allergy or dosing mix-up before they leave the counter.
            </p>
          </article>

          <article className="step-card gsap-item">
            <span className="step-num">03</span>
            <h3>Scannable 720p Pill-Bottle QR</h3>
            <p>
              One click renders a <strong>720p Sign-Speak slg.3.md ASL video</strong> and prints a bottle sticker. At
              10 PM, the patient points their phone camera to open a stateless mobile <code>/rx</code> care card with
              exact dates, warnings, and native ASL playback — zero app install.
            </p>
          </article>
        </div>
      </section>

      {/* 6. REAL PEOPLE, REAL USE CASES (WITH CURSOR SHEEN) */}
      <section id="use-cases" className="landing-section landing-section--bordered gsap-band" aria-label="Real-world clinical use cases">
        <div className="landing-section-head gsap-item">
          <span className="landing-kicker">REAL-WORLD CLINICAL WORKFLOWS</span>
          <h2 className="section-editorial-title">Built for the moments interpreters aren&apos;t there.</h2>
        </div>

        <div className="usecases-grid">
          <article className="usecase-card interactive-sheen gsap-item" onMouseMove={handleCardMouseMove}>
            <div className="usecase-tag"><Sparkles size={14} /> Community Pharmacy Counter</div>
            <h3>3-minute antibiotic pickup</h3>
            <p>
              A Deaf parent picks up Amoxicillin 500mg after urgent care. Instead of guessing what{" "}
              <code>PO BID x7d w/ food</code> means, the pharmacist verifies a sulfa allergy via live ASL Teach-Back and
              prints a 720p ASL QR sticker right onto the bag.
            </p>
          </article>

          <article className="usecase-card interactive-sheen gsap-item" onMouseMove={handleCardMouseMove}>
            <div className="usecase-tag"><CheckCircle2 size={14} /> Urgent-Care Discharge</div>
            <h3>Rescue inhaler safety (PRN)</h3>
            <p>
              Unlike antibiotics, an Albuterol <code>Q6H PRN</code> inhaler must never be taken on a forced 7-day timer.
              SignCare automatically detects PRN regimens, generates PRN-safe ASL instructions, and flags red-flag
              wheezing escalation clearly.
            </p>
          </article>

          <article className="usecase-card interactive-sheen gsap-item" onMouseMove={handleCardMouseMove}>
            <div className="usecase-tag"><QrCode size={14} /> 10 PM at Home</div>
            <h3>Zero-install mobile replay</h3>
            <p>
              Hours after leaving the clinic, the patient scans the bottle sticker on their phone. The stateless{" "}
              <code>/rx</code> card loads instantly with exact start/finish dates, red allergy callouts, and native ASL
              video — no login, no expired database session.
            </p>
          </article>
        </div>
      </section>

      {/* 7. COMPLEMENTARITY, ETHICS & IRIS 5 ARCHITECTURE */}
      <section id="safeguards" className="landing-section landing-section--bordered gsap-band" aria-label="Clinical safeguards and Sign-Speak IRIS 5 architecture">
        <div className="landing-section-head gsap-item">
          <span className="landing-kicker">ETHICS &amp; ENGINEERING RIGOR</span>
          <h2 className="section-editorial-title">Human interpreters stay first.</h2>
          <p className="section-editorial-sub">
            Aligned with NAD (July 2026), EUD Complementarity (Nov 2026), and ADA / ACA Section 1557 — powered end-to-end
            by six live Sign-Speak IRIS 5 endpoints.
          </p>
        </div>

        <div className="safeguards-grid">
          <div className="safeguard-col gsap-item">
            <span className="safeguard-kicker">01 · ONE-TAP ESCALATION</span>
            <h3>Certified interpreters for complex care</h3>
            <p>
              Diagnosis delivery, informed consent, and patient preference always belong to certified human interpreters.
              Every consult room includes a persistent <UserCheck size={14} style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
              <strong>Request Human Interpreter</strong> control.
            </p>
          </div>
          <div className="safeguard-col gsap-item">
            <span className="safeguard-kicker">02 · ZERO ACOUSTIC FEEDBACK</span>
            <h3>Half-duplex clinic speaker protection</h3>
            <p>
              Mutes <code>asr.1</code> and disables mic tracks during <code>/v1/audio/speech</code> playback with a{" "}
              <strong>500ms</strong> reverb tail cooldown and <strong>12s</strong> self-echo filter so open pharmacy
              counters never trigger audio loops.
            </p>
          </div>
          <div className="safeguard-col gsap-item">
            <span className="safeguard-kicker">03 · SIX LIVE IRIS 5 ENDPOINTS</span>
            <h3>Production verified, zero mocks</h3>
            <p>
              Integrates <code>/realtime/client_secrets</code> (WHIP WebRTC), <code>/audio/speech</code>,{" "}
              <code>/sign/generations</code> (<code>slg.3.md</code>), <code>/files</code> +{" "}
              <code>/sign/translations</code> (<code>iris.5.gaze</code>), and <code>/feedback</code> with server-side key
              isolation.
            </p>
          </div>
        </div>
      </section>

      {/* 8. FINAL EDITORIAL CTA BAND & FOOTER */}
      <section className="final-cta-band gsap-band" aria-label="Launch SignCare">
        <div className="final-cta-inner gsap-item">
          <h2 className="final-cta-title">Your pill bottle now speaks ASL.</h2>
          <p className="final-cta-sub">
            Test the live Sign-Speak IRIS 5 consult room, trigger ASL Teach-Back, or mint a scannable 720p pill-bottle QR
            sticker right in your browser.
          </p>
          <div className="hero-cta-row">
            <Link href="/app" className="btn-obsidian btn-obsidian--lg btn-arrow-hover">
              Launch Live Consult Room <ArrowRight size={16} className="arrow-icon" aria-hidden="true" />
            </Link>
            <Link
              href="/rx?m=Amoxicillin+500mg&dose=Take+1+capsule&freq=Morning+and+Evening&start=Dec+30&end=Jan+5&food=Take+with+food&allergy=sulfa"
              className="btn-outline-pill"
            >
              Preview Mobile /rx Card
            </Link>
          </div>
        </div>
      </section>

      <div className="landing-footer-wrap">
        <footer className="footer-note">
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
            <ShieldCheck size={15} aria-hidden="true" />
            SignCare complements — never replaces — certified human ASL interpreters (NAD 2026 · EUD · ADA §1557).
          </span>
          <span>Powered by Sign-Speak IRIS 5</span>
        </footer>
      </div>
    </div>
  );
}
