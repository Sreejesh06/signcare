"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Activity,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Pill,
  QrCode,
  ShieldCheck,
  Terminal,
  Users,
  Video,
} from "lucide-react";

const RX_SAMPLES = [
  {
    id: "amox",
    label: "Amoxicillin 500mg",
    raw: "Take 1 cap PO BID x7d w/ food. Avoid sulfa.",
    schedule: "Morning & Evening · 7 days",
    alert: "Avoid sulfa",
    chips: [
      { code: "PO", full: "By mouth" },
      { code: "BID", full: "2× daily (AM & PM)" },
      { code: "x7d", full: "7-day course" },
      { code: "w/ food", full: "Take with meal" },
    ],
  },
  {
    id: "albuterol",
    label: "Albuterol PRN",
    raw: "Take 2 puffs Q6H PRN for shortness of breath.",
    schedule: "As needed (PRN) · Max every 6h",
    alert: "Rescue inhaler — no fixed end date",
    chips: [
      { code: "Q6H", full: "Every 6 hours max" },
      { code: "PRN", full: "As needed for symptoms" },
    ],
  },
  {
    id: "ibuprofen",
    label: "Ibuprofen 400mg",
    raw: "Take 1 tab PO TID x5d PC w/ food.",
    schedule: "Morning, Midday & Evening · 5 days",
    alert: "Do not take on empty stomach",
    chips: [
      { code: "TID", full: "3× daily" },
      { code: "PC", full: "After meals" },
      { code: "x5d", full: "5-day course" },
    ],
  },
];

const API_LOGS = [
  {
    id: "req_9f4a",
    ts: "14:22:08.412",
    method: "POST",
    path: "/v1/realtime/client_secrets",
    model: "iris.5.view",
    status: 200,
    ms: "104ms",
    group: "webrtc",
  },
  {
    id: "req_9f4b",
    ts: "14:22:11.094",
    method: "POST",
    path: "/v1/audio/speech",
    model: "tts.1",
    status: 200,
    ms: "1.91s",
    group: "tts",
  },
  {
    id: "req_9f4c",
    ts: "14:22:19.830",
    method: "POST",
    path: "/v1/sign/generations",
    model: "slg.3.md",
    status: 200,
    ms: "8.12s",
    group: "slg",
  },
  {
    id: "req_9f4d",
    ts: "14:22:28.105",
    method: "POST",
    path: "/v1/sign/translations",
    model: "iris.5.gaze",
    status: 200,
    ms: "2.40s",
    group: "webrtc",
  },
  {
    id: "req_9f4e",
    ts: "14:22:31.662",
    method: "POST",
    path: "/v1/feedback",
    model: "segment-qa",
    status: 200,
    ms: "88ms",
    group: "slg",
  },
];

const CURL_SNIPPET = `curl -X POST https://signcare-henna.vercel.app/api/realtime/session \\
  -H "Content-Type: application/json" \\
  -d '{
    "slrModel": "iris.5.view",
    "avatar": "MALE",
    "transparent": true,
    "continuousSlr": true
  }'`;

export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const rxCardRef = useRef<HTMLDivElement>(null);
  const [sampleId, setSampleId] = useState("amox");
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const [consoleTab, setConsoleTab] = useState<"logs" | "keys" | "curl">("logs");
  const [logFilter, setLogFilter] = useState<"all" | "webrtc" | "slg" | "tts">("all");
  const [copied, setCopied] = useState(false);

  const sample = RX_SAMPLES.find((s) => s.id === sampleId) || RX_SAMPLES[0];
  const filteredLogs = logFilter === "all" ? API_LOGS : API_LOGS.filter((l) => l.group === logFilter);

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
        y: 18,
        opacity: 0,
        duration: 0.72,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform,opacity",
      });

      gsap.utils.toArray<HTMLElement>(".saas-reveal").forEach((el) => {
        gsap.from(el, {
          y: 20,
          opacity: 0,
          duration: 0.65,
          ease: "power3.out",
          immediateRender: false,
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start: "top 88%",
            once: true,
          },
        });
      });

      ScrollTrigger.refresh();
    }, rootRef);

    return () => ctx.revert();
  }, []);

  function handleCopy(text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div ref={rootRef} className="saas-landing">
      <div className="scroll-progress-track" aria-hidden="true">
        <div className="scroll-progress-bar" />
      </div>

      {/* ─── 1. SUNLIT HORIZON HERO ─── */}
      <header className="hero-atmosphere">
        <nav className="hero-nav" aria-label="Primary">
          <Link href="/" className="hero-brand">
            <img src="/signcare-logo.svg" alt="SignCare" width={26} height={26} />
            <span>SignCare</span>
          </Link>

          <div className="hero-nav-links">
            <a href="#product">Product</a>
            <a href="#developer">API &amp; Logs</a>
            <a href="#pricing">Pricing</a>
          </div>

          <Link href="/app" className="hero-nav-cta">
            Open Workspace
          </Link>
        </nav>

        <div className="hero-center">
          <div className="saas-eyebrow hero-stagger">
            <span className="status-dot-live" aria-hidden="true" />
            <span>Built on Sign-Speak IRIS 5</span>
          </div>

          <h1 className="hero-headline saas-hero-title hero-stagger">
            Real-time ASL <em className="serif-accent">for modern clinics.</em>
          </h1>

          <p className="hero-sub saas-hero-sub hero-stagger">
            Bi-directional WebRTC signing, structured Rx decoding, and scannable take-home ASL QR stickers — running
            directly in any browser with zero install.
          </p>

          <div className="hero-actions hero-stagger">
            <Link href="/app" className="btn-obsidian btn-obsidian--lg">
              Launch Workspace <ArrowRight size={15} className="cta-arrow" aria-hidden="true" />
            </Link>
            <Link href="/app#rx-bridge" className="btn-outline-pill">
              Open Rx Decoder
            </Link>
          </div>
        </div>
      </header>

      {/* ─── 2. PRODUCT & PROTOCOL ICON STRIP (ICONS INSTEAD OF TEXT CITATIONS) ─── */}
      <section className="saas-icon-strip" aria-label="Core platform stack">
        <div className="saas-icon-strip-inner">
          <span className="saas-icon-item" title="Sign-Speak IRIS 5">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="3.5" />
              <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
            </svg>
            <span>IRIS 5</span>
          </span>

          <span className="saas-icon-item" title="WebRTC Real-Time Media">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="6" r="3" />
              <circle cx="6.5" cy="16.5" r="3" />
              <circle cx="17.5" cy="16.5" r="3" />
              <path d="M10.2 8.5 7.8 14M13.8 8.5 16.2 14M9.5 16.5h5" />
            </svg>
            <span>WebRTC</span>
          </span>

          <span className="saas-icon-item" title="WebGL 2 Alpha Compositor">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <polygon points="12 3 21 8 21 16 12 21 3 16 3 8 12 3" />
              <path d="M12 12 21 8M12 12v9M12 12 3 8" />
            </svg>
            <span>WebGL 2</span>
          </span>

          <span className="saas-icon-item" title="Next.js App Router">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="9" />
              <path d="M9 15.5V8.5l7.5 9.5M15 8.5v4.5" />
            </svg>
            <span>Next.js</span>
          </span>

          <span className="saas-icon-item" title="Mobile Take-Home QR">
            <QrCode size={19} strokeWidth={1.8} />
            <span>Mobile QR</span>
          </span>

          <span className="saas-icon-item" title="ADA Section 1557 Aligned">
            <ShieldCheck size={19} strokeWidth={1.8} />
            <span>ADA §1557</span>
          </span>
        </div>
      </section>

      <main className="saas-main">
        {/* ─── 3. SAAS FEATURE BENTO (CLEAN PRODUCT CARDS) ─── */}
        <section id="product" className="saas-section saas-reveal">
          <div className="saas-section-head">
            <span className="saas-kicker">PLATFORM</span>
            <h2 className="saas-h2">
              One workspace for <em className="serif-accent">counter &amp; discharge.</em>
            </h2>
            <p className="saas-lead">
              Built for pharmacies, urgent care desks, and discharge nurses. Complement certified human interpreters
              with instant ASL clarity at every routine handoff.
            </p>
          </div>

          <div className="saas-bento">
            {/* Card 1: Live WebRTC Room */}
            <article className="saas-bento-card">
              <div className="saas-bento-icon">
                <Video size={18} />
              </div>
              <h3>Bi-Directional ASL Room</h3>
              <p>
                Continuous ASL-to-English recognition paired with a 60fps transparent WebGL signing avatar and
                half-duplex speaker echo guard.
              </p>
              <div className="saas-pill-row">
                <span className="saas-mono-pill">iris.5.view</span>
                <span className="saas-mono-pill">asr.1</span>
                <span className="saas-mono-pill">60fps WebGL</span>
              </div>
            </article>

            {/* Card 2: ASL Teach-Back Gate */}
            <article className="saas-bento-card">
              <div className="saas-bento-icon">
                <CheckCircle2 size={18} />
              </div>
              <h3>Explicit ASL Teach-Back</h3>
              <p>
                Never mistake a polite nod for understanding. Patients sign back dosage and allergy warnings to log a
                verified confirmation before discharge.
              </p>
              <div className="saas-pill-row">
                <span className="saas-mono-pill saas-mono-pill--ok">Dosage Verified</span>
                <span className="saas-mono-pill">Allergy Guard</span>
              </div>
            </article>

            {/* Card 3: Human Interpreter Handoff */}
            <article className="saas-bento-card">
              <div className="saas-bento-icon">
                <Users size={18} />
              </div>
              <h3>Human-First Escalation</h3>
              <p>
                One-click handoff to a certified human interpreter for complex diagnoses or consent — keeping ADA §1557
                compliance front and center.
              </p>
              <div className="saas-pill-row">
                <span className="saas-mono-pill">ADA §1557</span>
                <span className="saas-mono-pill">Zero Lock-In</span>
              </div>
            </article>

            {/* Card 4 (Wide): Interactive Rx Decoder & QR Preview */}
            <article className="saas-bento-card saas-bento-card--wide">
              <div className="saas-bento-wide-left">
                <div className="saas-bento-icon">
                  <Pill size={18} />
                </div>
                <h3>Structured Rx Decoder &amp; Bottle QR</h3>
                <p>
                  Expand Latin pharmacy codes into exact calendar dates, PRN-safe instructions, and a scannable 720p
                  mobile ASL card that works without an app.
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
              </div>

              <div ref={rxCardRef} className="saas-bento-wide-right">
                <div className="saas-rx-mini-raw">
                  <span className="saas-mini-tag">INPUT LABEL</span>
                  <code>{sample.raw}</code>
                </div>
                <div className="saas-rx-mini-decoded">
                  <span className="saas-mini-tag saas-mini-tag--teal">DECODED OUTPUT</span>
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
          </div>
        </section>

        {/* ─── 4. DEVELOPER & CLINIC OPS CONSOLE (PROPER SAAS LOGS + API KEYS) ─── */}
        <section id="developer" className="saas-section saas-reveal">
          <div className="saas-section-head">
            <span className="saas-kicker">DEVELOPER &amp; OPS</span>
            <h2 className="saas-h2">
              Observable APIs. <em className="serif-accent">Server-side keys.</em>
            </h2>
            <p className="saas-lead">
              Every Sign-Speak IRIS 5 credential stays strictly server-side with per-IP rate limiting, ephemeral WebRTC
              client secrets, and structured request logs.
            </p>
          </div>

          <div className="saas-console">
            <div className="saas-console-bar">
              <div className="saas-console-tabs" role="tablist" aria-label="Console views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={consoleTab === "logs"}
                  className={`saas-console-tab ${consoleTab === "logs" ? "is-active" : ""}`}
                  onClick={() => setConsoleTab("logs")}
                >
                  <Activity size={14} /> Live Logs
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={consoleTab === "keys"}
                  className={`saas-console-tab ${consoleTab === "keys" ? "is-active" : ""}`}
                  onClick={() => setConsoleTab("keys")}
                >
                  <KeyRound size={14} /> API Keys
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={consoleTab === "curl"}
                  className={`saas-console-tab ${consoleTab === "curl" ? "is-active" : ""}`}
                  onClick={() => setConsoleTab("curl")}
                >
                  <Terminal size={14} /> Quickstart
                </button>
              </div>

              <div className="saas-console-status">
                <span className="status-dot-live" aria-hidden="true" />
                <span>sign-speak.com · us-east</span>
              </div>
            </div>

            {consoleTab === "logs" && (
              <div className="saas-console-body">
                <div className="saas-log-filters">
                  {(["all", "webrtc", "slg", "tts"] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      className={`saas-log-filter ${logFilter === f ? "is-active" : ""}`}
                      onClick={() => setLogFilter(f)}
                    >
                      {f.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="saas-log-table" role="table" aria-label="Sign-Speak API request logs">
                  {filteredLogs.map((log) => (
                    <div key={log.id} className="saas-log-row" role="row">
                      <span className="saas-log-ts">{log.ts}</span>
                      <span className="saas-log-status">{log.status} OK</span>
                      <span className="saas-log-method">{log.method}</span>
                      <span className="saas-log-path">{log.path}</span>
                      <span className="saas-log-model">{log.model}</span>
                      <span className="saas-log-ms">{log.ms}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {consoleTab === "keys" && (
              <div className="saas-console-body">
                <div className="saas-key-row">
                  <div>
                    <div className="saas-key-name">
                      <strong>SIGN_SPEAK_API_KEY</strong>
                      <span className="saas-key-badge">Production · Server-Only</span>
                    </div>
                    <code className="saas-key-mask">sk_live_••••••••••••••••••••••••8f4a</code>
                  </div>
                  <div className="saas-key-meta">
                    <span>Rate limit: 20 req/min</span>
                    <span className="saas-log-status">Active</span>
                  </div>
                </div>

                <div className="saas-key-row">
                  <div>
                    <div className="saas-key-name">
                      <strong>Ephemeral WebRTC Secret</strong>
                      <span className="saas-key-badge">Browser-Safe · Single Session</span>
                    </div>
                    <code className="saas-key-mask">ek_rt_••••••••••••••••••••••••3c9d</code>
                  </div>
                  <div className="saas-key-meta">
                    <span>Minted via /api/realtime/session</span>
                    <span className="saas-log-status">104ms</span>
                  </div>
                </div>
              </div>
            )}

            {consoleTab === "curl" && (
              <div className="saas-console-body">
                <div className="saas-code-head">
                  <span>Mint an ephemeral IRIS 5 WebRTC session</span>
                  <button
                    type="button"
                    className="saas-copy-btn"
                    onClick={() => handleCopy(CURL_SNIPPET)}
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="saas-code-pre">{CURL_SNIPPET}</pre>
              </div>
            )}
          </div>
        </section>

        {/* ─── 5. COMPACT PERFORMANCE METRICS (SERIF + MONO DIFFERENTIATION) ─── */}
        <section className="saas-metrics-strip saas-reveal" aria-label="Measured runtime telemetry">
          <div className="saas-metric-cell">
            <span className="saas-metric-num">104ms</span>
            <span className="saas-metric-label">WebRTC session mint</span>
          </div>
          <div className="saas-metric-cell">
            <span className="saas-metric-num">720p</span>
            <span className="saas-metric-label">Take-home ASL MP4</span>
          </div>
          <div className="saas-metric-cell">
            <span className="saas-metric-num">60fps</span>
            <span className="saas-metric-label">WebGL alpha shader</span>
          </div>
          <div className="saas-metric-cell">
            <span className="saas-metric-num">0</span>
            <span className="saas-metric-label">Patient app installs</span>
          </div>
        </section>

        {/* ─── 6. SIMPLE SAAS PRICING ─── */}
        <section id="pricing" className="saas-section saas-reveal">
          <div className="saas-section-head">
            <span className="saas-kicker">PRICING</span>
            <h2 className="saas-h2">
              Predictable pricing, <em className="serif-accent">not per-minute fees.</em>
            </h2>
            <p className="saas-lead">
              Traditional video interpreting bills $3.49–$4.95 per minute. SignCare gives clinics a flat monthly seat
              while reserving human VRI for complex care.
            </p>
          </div>

          <div className="saas-pricing-grid">
            <article className="saas-price-card">
              <div className="saas-price-tier">Clinic &amp; Pharmacy</div>
              <div className="saas-price-val">
                <span className="saas-price-num">$99</span>
                <span className="saas-price-per">/ month per counter</span>
              </div>
              <ul className="saas-price-list">
                <li><Check size={14} /> Unlimited bi-directional IRIS 5 rooms</li>
                <li><Check size={14} /> Structured Rx decoder &amp; 720p QR stickers</li>
                <li><Check size={14} /> Explicit ASL Teach-Back confirmation log</li>
                <li><Check size={14} /> One-click human interpreter escalation</li>
              </ul>
              <Link href="/app" className="btn-obsidian" style={{ width: "100%", justifyContent: "center" }}>
                Launch Workspace <ArrowRight size={14} className="cta-arrow" />
              </Link>
            </article>

            <article className="saas-price-card saas-price-card--muted">
              <div className="saas-price-tier">Health System</div>
              <div className="saas-price-val">
                <span className="saas-price-num">Custom</span>
                <span className="saas-price-per">multi-site deployment</span>
              </div>
              <ul className="saas-price-list">
                <li><Check size={14} /> Multi-clinic SSO &amp; role-based access</li>
                <li><Check size={14} /> Direct EHR / pharmacy dispensing webhooks</li>
                <li><Check size={14} /> Dedicated certified VRI routing &amp; SLA</li>
                <li><Check size={14} /> Central API audit logs &amp; key rotation</li>
              </ul>
              <Link href="/app#rx-bridge" className="btn-outline-pill" style={{ width: "100%", justifyContent: "center" }}>
                Explore Rx Studio
              </Link>
            </article>
          </div>
        </section>

        {/* ─── 7. FINAL CTA ─── */}
        <section className="saas-final-cta saas-reveal">
          <h2 className="saas-h2">
            Ready at the counter <em className="serif-accent">in one click.</em>
          </h2>
          <p className="saas-lead" style={{ margin: "12px auto 0" }}>
            Open a live Sign-Speak IRIS 5 consultation room or generate a scannable pill-bottle QR sticker now.
          </p>
          <div className="hero-actions" style={{ marginTop: 26 }}>
            <Link href="/app" className="btn-obsidian btn-obsidian--lg">
              Launch Workspace <ArrowRight size={15} className="cta-arrow" />
            </Link>
            <Link href="/app#rx-bridge" className="btn-outline-pill">
              Open Rx Decoder
            </Link>
          </div>
        </section>

        <footer className="footer-note">
          <span>SignCare · Powered by Sign-Speak IRIS 5</span>
          <span>Complements — never replaces — certified human ASL interpreters.</span>
        </footer>
      </main>
    </div>
  );
}
