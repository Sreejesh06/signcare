"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  HeartHandshake,
  MessageSquare,
  Pill,
  QrCode,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";

const RX_SAMPLES = [
  {
    id: "amox",
    label: "Amoxicillin 500mg",
    raw: "Take 1 cap PO BID x7d w/ food. Avoid sulfa.",
    schedule: "Take 1 capsule · Morning & Evening for 7 days",
    alert: "Safety warning: Avoid sulfa",
    chips: [
      { code: "PO", full: "By mouth" },
      { code: "BID", full: "2 times a day (Morning & Evening)" },
      { code: "x7d", full: "Finish all 7 days" },
      { code: "w/ food", full: "Take with a meal" },
    ],
  },
  {
    id: "albuterol",
    label: "Albuterol Inhaler",
    raw: "Take 2 puffs Q6H PRN for shortness of breath.",
    schedule: "2 puffs as needed · At most every 6 hours",
    alert: "Rescue inhaler — use only when symptoms start",
    chips: [
      { code: "Q6H", full: "Wait at least 6 hours between doses" },
      { code: "PRN", full: "Only when needed (not on a fixed timer)" },
    ],
  },
  {
    id: "ibuprofen",
    label: "Ibuprofen 400mg",
    raw: "Take 1 tab PO TID x5d PC w/ food.",
    schedule: "Take 1 tablet · Morning, Midday & Evening for 5 days",
    alert: "Do not take on an empty stomach",
    chips: [
      { code: "TID", full: "3 times a day" },
      { code: "PC", full: "After meals" },
      { code: "x5d", full: "For 5 days" },
    ],
  },
];

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const rxCardRef = useRef<HTMLDivElement>(null);
  const [sampleId, setSampleId] = useState("amox");
  const [activeChip, setActiveChip] = useState<string | null>(null);

  const sample = RX_SAMPLES.find((s) => s.id === sampleId) || RX_SAMPLES[0];

  useEffect(() => {
    setActiveChip(null);
    if (!rxCardRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      rxCardRef.current,
      { opacity: 0.55, y: 6 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }
    );
  }, [sampleId]);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || !rootRef.current) return;

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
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

      gsap.from(".hero-stagger", {
        y: 14,
        duration: 0.55,
        stagger: 0.06,
        ease: "power3.out",
        clearProps: "transform",
      });

      gsap.utils.toArray<HTMLElement>(".saas-reveal").forEach((el) => {
        gsap.from(el, {
          y: 16,
          duration: 0.55,
          ease: "power3.out",
          immediateRender: false,
          clearProps: "transform",
          scrollTrigger: {
            trigger: el,
            start: "top 90%",
            once: true,
          },
        });
      });

      ScrollTrigger.refresh();
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="saas-landing">
      <div className="scroll-progress-track" aria-hidden="true">
        <div className="scroll-progress-bar" />
      </div>

      {/* ─── 1. SUNLIT HORIZON HERO (HUMAN PROMISE FIRST) ─── */}
      <header className="hero-atmosphere">
        <nav className="hero-nav" aria-label="Primary">
          <Link href="/" className="hero-brand">
            <img src="/signcare-logo.svg" alt="SignCare" width={26} height={26} />
            <span>SignCare</span>
          </Link>

          <div className="hero-nav-links">
            <a href="#why">Why SignCare</a>
            <a href="#decoder">Try Rx Decoder</a>
            <a href="#how">How it works</a>
            <a href="#pricing">For Clinics</a>
          </div>

          <Link href="/app" className="hero-nav-cta">
            Open Clinic Room
          </Link>
        </nav>

        <div className="hero-center">
          <div className="saas-eyebrow hero-stagger">
            <span className="status-dot-live" aria-hidden="true" />
            <span>ASL for Pharmacies &amp; Discharge Counters</span>
          </div>

          <h1 className="hero-headline saas-hero-title hero-stagger">
            Every Deaf patient leaves <em className="serif-accent">knowing their medicine.</em>
          </h1>

          <p className="hero-sub saas-hero-sub hero-stagger">
            Two-way ASL at the pharmacy counter, verified Teach-Back before discharge, and a scannable ASL video
            sticker on every pill bottle — in any browser, with no app to download.
          </p>

          <div className="hero-actions hero-stagger">
            <Link href="/app" className="btn-obsidian btn-obsidian--lg">
              Start a Live Counter Session <ArrowRight size={15} className="cta-arrow" aria-hidden="true" />
            </Link>
            <Link href="/app#rx-bridge" className="btn-outline-pill">
              Try the Pill-Bottle Decoder
            </Link>
          </div>
        </div>
      </header>

      {/* ─── 2. CLINICAL REALITY STRIP (WHY THIS MATTERS IN NUMBERS) ─── */}
      <section className="human-stats-strip" aria-label="Clinical reality for Deaf pharmacy patients">
        <div className="human-stats-inner">
          <div className="human-stat">
            <span className="human-stat-num">12%</span>
            <p className="human-stat-text">
              of Deaf ASL patients report taking prescriptions without fully understanding how to use them
              <span className="human-stat-src"> · PMC10703513</span>
            </p>
          </div>
          <div className="human-stat">
            <span className="human-stat-num">3.7×</span>
            <p className="human-stat-text">
              higher odds of inadequate health literacy when care instructions rely on written English alone
              <span className="human-stat-src"> · PMC13329732</span>
            </p>
          </div>
          <div className="human-stat">
            <span className="human-stat-num">3 min</span>
            <p className="human-stat-text">
              average pharmacy counter pickup — too brief to wait 15 minutes for a video interpreter, too risky to guess
            </p>
          </div>
        </div>
      </section>

      <main className="saas-main">
        {/* ─── 3. THE REAL-WORLD PROBLEM + WHO IT HELPS ─── */}
        <section id="why" className="saas-section saas-reveal">
          <div className="saas-section-head">
            <span className="saas-kicker">THE 10 PM KITCHEN PROBLEM</span>
            <h2 className="saas-h2">
              A polite nod at the counter <em className="serif-accent">isn&apos;t understanding.</em>
            </h2>
            <p className="saas-lead">
              A Deaf patient picks up a bottle reading <code>Take 1 cap PO BID x7d w/ food</code>. Passing paper notes
              across a busy counter feels rushed, so they smile and nod — what the Deaf community calls the{" "}
              <strong>&ldquo;Deaf nod.&rdquo;</strong> Hours later at 10 PM in their kitchen, they&apos;re left guessing
              when to stop, whether it&apos;s safe with an allergy, or how often to take it.
            </p>
          </div>

          <div className="persona-grid">
            <article className="persona-card">
              <div className="persona-head">
                <div className="saas-bento-icon">
                  <Stethoscope size={18} />
                </div>
                <span className="persona-label">FOR PHARMACISTS &amp; CLINIC TEAMS</span>
              </div>
              <h3>Clear counseling in 3 minutes — without holding up the line.</h3>
              <p>
                Open one browser tab at the counter. Speak naturally while your patient sees clear ASL, verify they
                understood the dose and allergy warning, and print a QR sticker for the bag.
              </p>
              <ul className="persona-list">
                <li><Check size={14} /> No 15-minute video interpreter wait for routine pickups</li>
                <li><Check size={14} /> Documented ASL Teach-Back confirmation before handoff</li>
                <li><Check size={14} /> Works on any existing counter tablet or laptop</li>
              </ul>
            </article>

            <article className="persona-card">
              <div className="persona-head">
                <div className="saas-bento-icon">
                  <HeartHandshake size={18} />
                </div>
                <span className="persona-label">FOR DEAF PATIENTS &amp; FAMILIES</span>
              </div>
              <h3>Your prescription explained in ASL — at the counter and at home.</h3>
              <p>
                See exact calendar dates instead of cryptic abbreviations like <code>PO BID x7d</code>. At 10 PM, point
                your phone camera at the bottle sticker to replay your full ASL care plan anytime.
              </p>
              <ul className="persona-list">
                <li><Check size={14} /> Exact start &amp; finish dates plus bold red allergy alerts</li>
                <li><Check size={14} /> Zero app downloads, logins, or accounts required</li>
                <li><Check size={14} /> Request a live human interpreter in one tap anytime</li>
              </ul>
            </article>
          </div>
        </section>

        {/* ─── 4. INTERACTIVE PILL-BOTTLE DECODER PREVIEW ─── */}
        <section id="decoder" className="saas-section saas-reveal">
          <div className="saas-section-head">
            <span className="saas-kicker">TRY IT RIGHT HERE</span>
            <h2 className="saas-h2">
              See how a cryptic label becomes <em className="serif-accent">plain ASL clarity.</em>
            </h2>
            <p className="saas-lead">
              Choose a common prescription below and click any medical abbreviation to see what SignCare turns into
              visual schedules and a scannable bottle video.
            </p>
          </div>

          <article className="saas-bento-card saas-bento-card--wide">
            <div className="saas-bento-wide-left">
              <div className="saas-bento-icon">
                <Pill size={18} />
              </div>
              <h3>Interactive Pill-Bottle Decoder</h3>
              <p>
                Expands pharmacy shorthand into exact calendar dates, treats as-needed (PRN) rescue inhalers safely, and
                flags allergy warnings in plain view.
              </p>
              <div className="saas-sample-tabs" role="tablist" aria-label="Sample prescriptions">
                {RX_SAMPLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={s.id === sampleId}
                    className={`saas-sample-tab ${s.id === sampleId ? "is-active" : ""}`}
                    onClick={() => setSampleId(s.id)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div style={{ marginTop: 18 }}>
                <Link href="/app#rx-bridge" className="btn-obsidian">
                  Open Full Rx &amp; QR Studio <ArrowRight size={14} className="cta-arrow" />
                </Link>
              </div>
            </div>

            <div ref={rxCardRef} className="saas-bento-wide-right">
              <div className="saas-rx-mini-raw">
                <span className="saas-mini-tag">WHAT&apos;S PRINTED ON THE BOTTLE</span>
                <code>{sample.raw}</code>
              </div>
              <div className="saas-rx-mini-decoded">
                <span className="saas-mini-tag saas-mini-tag--teal">WHAT YOUR PATIENT SEES IN ASL</span>
                <strong>{sample.schedule}</strong>
                <span className="saas-mini-alert">{sample.alert}</span>
                <div className="saas-rx-chips">
                  {sample.chips.map((chip) => {
                    const open = activeChip === chip.code;
                    return (
                      <button
                        key={chip.code}
                        type="button"
                        className={`rx-chip-btn ${open ? "is-open" : ""}`}
                        onClick={() => setActiveChip(open ? null : chip.code)}
                      >
                        <span>{chip.code}</span>
                        {open ? <span className="rx-chip-meaning">→ {chip.full}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </article>
        </section>

        {/* ─── 5. HOW A 3-MINUTE PICKUP WORKS (SIMPLE 1-2-3 STORY) ─── */}
        <section id="how" className="saas-section saas-reveal">
          <div className="saas-section-head">
            <span className="saas-kicker">HOW IT WORKS</span>
            <h2 className="saas-h2">
              Three minutes at the counter. <em className="serif-accent">Peace of mind at home.</em>
            </h2>
            <p className="saas-lead">
              Designed around the real rhythm of a pharmacy pickup or urgent-care discharge — no training manual
              required.
            </p>
          </div>

          <div className="steps-three-grid">
            <article className="step-story-card">
              <div className="step-story-top">
                <span className="step-story-num">01</span>
                <MessageSquare size={18} className="step-story-icon" />
              </div>
              <h3>Talk face-to-face in ASL</h3>
              <p>
                Speak normally at the counter while your patient watches clear, natural ASL on screen. When they sign a
                question back, you immediately hear and read it in English.
              </p>
            </article>

            <article className="step-story-card">
              <div className="step-story-top">
                <span className="step-story-num">02</span>
                <CheckCircle2 size={18} className="step-story-icon" />
              </div>
              <h3>Verify with ASL Teach-Back</h3>
              <p>
                Before handing over the medication, SignCare prompts a quick Teach-Back check. The patient signs back
                their dosage and allergy warning so nobody relies on a polite nod.
              </p>
            </article>

            <article className="step-story-card">
              <div className="step-story-top">
                <span className="step-story-num">03</span>
                <QrCode size={18} className="step-story-icon" />
              </div>
              <h3>Print the take-home QR sticker</h3>
              <p>
                Stick a scannable QR label onto the bottle or pharmacy bag. At 10 PM, the patient scans it with any
                phone camera to replay their ASL care video, calendar dates, and allergy alert.
              </p>
            </article>
          </div>
        </section>

        {/* ─── 6. TRUST & INTERPRETER COMPLEMENTARITY (WHAT CLINICS & DEAF USERS NEED TO HEAR) ─── */}
        <section className="saas-section saas-reveal">
          <div className="trust-banner">
            <div className="trust-banner-left">
              <span className="saas-kicker">HUMAN INTERPRETERS STAY FIRST</span>
              <h2 className="saas-h2" style={{ marginTop: 8 }}>
                Built to bridge routine handoffs — <em className="serif-accent">never replace human interpreters.</em>
              </h2>
              <p className="saas-lead">
                Certified human ASL interpreters are irreplaceable for nuanced clinical conversations. SignCare is built
                specifically for the 3-minute pharmacy pickup and take-home bottle gap where no interpreter is present.
              </p>
            </div>

            <div className="trust-banner-right">
              <div className="trust-rule">
                <Clock size={16} />
                <div>
                  <strong>Great fit for SignCare</strong>
                  <p>Routine medication pickups, dosage &amp; food clarifications, refill questions, and take-home QR stickers.</p>
                </div>
              </div>
              <div className="trust-rule">
                <Users size={16} />
                <div>
                  <strong>Always escalate to a human interpreter</strong>
                  <p>Complex diagnoses, surgical consent, mental health care, or any moment a patient asks — one click away.</p>
                </div>
              </div>
              <div className="trust-rule">
                <ShieldCheck size={16} />
                <div>
                  <strong>Aligned with ADA Section 1557</strong>
                  <p>Supports effective communication obligations while respecting Deaf community standards and patient choice.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ─── 7. CLINIC PRICING (PLAIN ECONOMICS, ZERO DEV JARGON) ─── */}
        <section id="pricing" className="saas-section saas-reveal">
          <div className="saas-section-head">
            <span className="saas-kicker">FOR PHARMACIES &amp; CLINICS</span>
            <h2 className="saas-h2">
              Predictable monthly access — <em className="serif-accent">not $4.95 every minute.</em>
            </h2>
            <p className="saas-lead">
              Keep per-minute video interpreting for long clinical visits, and equip every pickup counter with instant
              ASL counseling and printable QR stickers for a flat monthly rate.
            </p>
          </div>

          <div className="saas-pricing-grid">
            <article className="saas-price-card">
              <div className="saas-price-tier">Independent Pharmacy &amp; Urgent Care</div>
              <div className="saas-price-val">
                <span className="saas-price-num">$99</span>
                <span className="saas-price-per">/ month per counter</span>
              </div>
              <ul className="saas-price-list">
                <li><Check size={14} /> Unlimited two-way ASL counter sessions</li>
                <li><Check size={14} /> Pill-bottle decoder &amp; printable ASL QR stickers</li>
                <li><Check size={14} /> Explicit ASL Teach-Back confirmation log</li>
                <li><Check size={14} /> One-click handoff to your human interpreter line</li>
              </ul>
              <Link href="/app" className="btn-obsidian" style={{ width: "100%", justifyContent: "center" }}>
                Start a Live Session <ArrowRight size={14} className="cta-arrow" />
              </Link>
            </article>

            <article className="saas-price-card saas-price-card--muted">
              <div className="saas-price-tier">Hospital &amp; Pharmacy Chain</div>
              <div className="saas-price-val">
                <span className="saas-price-num">Custom</span>
                <span className="saas-price-per">multi-location rollout</span>
              </div>
              <ul className="saas-price-list">
                <li><Check size={14} /> Multi-clinic staff sign-in &amp; compliance reporting</li>
                <li><Check size={14} /> Direct pharmacy label &amp; discharge workflow integration</li>
                <li><Check size={14} /> Custom routing to your certified VRI provider</li>
                <li><Check size={14} /> Dedicated onboarding for pharmacy &amp; nursing teams</li>
              </ul>
              <Link href="/app#rx-bridge" className="btn-outline-pill" style={{ width: "100%", justifyContent: "center" }}>
                Try the Pill-Bottle Decoder
              </Link>
            </article>
          </div>
        </section>

        {/* ─── 8. FINAL CTA ─── */}
        <section className="saas-final-cta saas-reveal">
          <h2 className="saas-h2">
            Make your next pickup <em className="serif-accent">clear in ASL.</em>
          </h2>
          <p className="saas-lead" style={{ margin: "12px auto 0" }}>
            Open a live counter session or print your first scannable pill-bottle ASL sticker right now — no signup or
            download required.
          </p>
          <div className="hero-actions" style={{ marginTop: 26 }}>
            <Link href="/app" className="btn-obsidian btn-obsidian--lg">
              Start a Live Counter Session <ArrowRight size={15} className="cta-arrow" />
            </Link>
            <Link href="/app#rx-bridge" className="btn-outline-pill">
              Try the Pill-Bottle Decoder
            </Link>
          </div>
        </section>

        <footer className="footer-note">
          <span>SignCare · Built with Sign-Speak IRIS 5</span>
          <span>Complements — never replaces — certified human ASL interpreters.</span>
        </footer>
      </main>
    </div>
  );
}
