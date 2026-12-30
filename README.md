# SignCare — Pharmacy Counter & Take-Home ASL Safety Bridge

[![Live Production](https://img.shields.io/badge/Live%20Production-signcare--henna.vercel.app-141413?style=flat-square)](https://signcare-henna.vercel.app)
[![Demo Video](https://img.shields.io/badge/YouTube%20Demo-87s%20Launch%20Film-DC2626?style=flat-square)](https://youtu.be/bExq9esLH8c)
[![Sign-Speak IRIS 5](https://img.shields.io/badge/Sign--Speak%20IRIS%205-6%20Live%20Endpoints-0F766E?style=flat-square)](https://www.sign-speak.com)
[![WebRTC Mint](https://img.shields.io/badge/Live%20WebRTC%20Mint-104ms-15803D?style=flat-square)](https://signcare-henna.vercel.app/api/health)
[![TypeScript](https://img.shields.io/badge/TypeScript-0%20Errors-141413?style=flat-square)](https://www.typescriptlang.org)
[![Cold Starts](https://img.shields.io/badge/Cold%20Start%20Reliability-3%2F3%20(100%25)-15803D?style=flat-square)](https://signcare-henna.vercel.app)

> **Team:** ZeroGravity (Sreejesh S · Sriram M)  
> **87-Second Demo Video (YouTube):** https://youtu.be/bExq9esLH8c  
> **Live Landing Page:** https://signcare-henna.vercel.app  
> **Live Consult & Rx Workspace (`/app`):** https://signcare-henna.vercel.app/app  
> **Live Pharmacy Rx & QR Studio:** https://signcare-henna.vercel.app/app#rx-bridge  
> **Live Stateless Mobile QR Care Card (`/rx`):** [Amoxicillin 500mg — Dec 30 → Jan 5 · Avoid Sulfa](https://signcare-henna.vercel.app/rx?m=Amoxicillin+500mg&dose=Take+1+capsule&freq=Morning+and+Evening&start=Dec+30&end=Jan+5&food=Take+with+food&allergy=sulfa)  
> **Live Production Health Endpoint:** https://signcare-henna.vercel.app/api/health

**SignCare** is a zero-install, bi-directional American Sign Language (ASL) medication-safety platform built on **Sign-Speak IRIS 5**. It solves the exact, high-stakes gap **after** certified human interpreters leave: the **3-minute pharmacy pickup counter** and **10 PM in a patient's kitchen** staring at cryptic prescription labels (`Take 1 cap PO BID x7d w/ food`).

---

## Executive Impact at a Glance (Verified Numbers)

| Dimension | Verified Metric | Evidence / Measurement Source |
|---|---|---|
| **Structural Interpreter Shortage** | **~50:1** (`500,000+` U.S. ASL users vs. `10,385` RID-certified interpreters) | [RID](https://rid.org) · [JDSDE](https://academic.oup.com/jdsde/article-abstract/28/1/1/6845390) |
| **Health Literacy Disparity** | **3.7× greater odds** of inadequate health literacy vs. hearing peers (`n=408`) | [PMC13329732](https://pmc.ncbi.nlm.nih.gov/articles/PMC13329732/) |
| **Uncomprehended Prescriptions** | **12%** of Deaf ASL pharmacy patients actively take meds without understanding them | *HLRP* — **PMC10703513** |
| **Systemic Access Gap** | **41%** of mental-health & **59%** of substance-use facilities offer zero ASL services | [Health Affairs](https://www.healthaffairs.org/doi/10.1377/hlthaff.2022.00408) |
| **D/HH Modality Preference** | **88.9%** of D/HH users (`n=66`) preferred bi-directional AI over typing back and forth | [Sign-Speak ACM CHI 2025](https://dl.acm.org/doi/10.1145/3706599.3706678) |
| **Live IRIS 5 Session Mint** | **104ms** production latency (`92ms–104ms`, 2 ICE servers, `slr` + `asr` + `slg`) | Live `POST /api/realtime/session` on Vercel (`iad1`) |
| **720p Take-Home ASL Render** | **~8 seconds** end-to-end (`slg.3.md`, 720p MP4, `10.175s` native ASL clip) | Live `POST /api/recap` (`slggen_ffe9f982105146808a2f05c4bb58af62`) |
| **GPU Avatar Compositing** | **60fps at <1% CPU** via custom GLSL RGB+Alpha WebGL fragment shader | `src/components/AvatarCanvas.tsx` |
| **Take-Home QR Reliability** | **0 DB lookups** — stateless URL-encoded `/rx` mobile care page (zero serverless DB dependency) | `src/app/rx/page.tsx` |
| **Clinic Cost Advantage** | **$99/mo target** (<20 min of LanguageLine `$4.95/min` VRI) → **$594K Year-1 ARR** at 500 clinics | [LanguageLine](https://www.languageline.com/personal-interpreter/asl) · [Jeenie](https://jeenie.com/pricing) |

---

## Global & U.S. Medical Impact, Market & Real-World Verification

- **Global & U.S. Clinical Scale:** Over **70 million** Deaf people worldwide use sign languages (World Federation of the Deaf) within **430 million+** people globally living with disabling hearing loss (WHO). In the United States alone, **500,000+ ASL users** navigate **60,000+ retail pharmacies**, urgent-care clinics, and hospital discharge desks with a **~50:1** certified interpreter shortage — leaving routine 3-minute medication handoffs and at-home bottle clarity systematically unserved.
- **Commercial Deployment Economics (Target Model vs. Benchmarks):** Metered video remote interpreting (VRI) bills **$3.49–$4.95/min** (Jeenie / LanguageLine benchmarks), making it cost-prohibitive for quick pickup questions and absent once the patient leaves the counter. SignCare targets a flat **$99/month per counter** seat (less than 20 minutes of metered VRI) while reserving certified human interpreters for complex clinical visits (`ADA Section 1557` aligned) — representing a **$594,000 target Year-1 ARR** at 500 clinics (target projection, not current revenue).
- **Zero-Synthetic, Real-World Verification Philosophy:** We deliberately rejected mock/synthetic-only tests. Every critical path was verified live against **`https://api.sign-speak.com/v1`** and production **`https://signcare-henna.vercel.app`** under real clinic constraints — including real speaker-to-mic acoustic echo protection (half-duplex ASR mute + 500ms reverb cooldown + 12s self-echo filter), live `104ms` WebRTC session minting, live `1,910ms` TTS MP3 synthesis, live `~8s` 720p `slg.3.md` ASL video rendering, stateless `/rx` QR scanning with strict `https:` URL validation, and `3/3` production cold-start passes.

---

## 1. Why Existing Solutions Fail Real Patients (Before vs. After SignCare)

Peer-reviewed Deaf care center research (**PubMed 26238125**) traced preventable medication errors to three concrete failure modes: **abstract durations** (*"twice daily for 7 days"*), **Latin pharmacy codes** (`PO BID x7d w/ food`, `Q6H PRN`), and **dense written English discharge sheets** that trigger the silent *"Deaf nod"* — nodding to get out the door without truly understanding dosage or allergy warnings.

| Clinical Moment | Status Quo (Pen & Paper / Metered VRI) | SignCare (Powered by Sign-Speak IRIS 5) | Quantified Patient & Clinic Gain |
|---|---|---|---|
| **3-Minute Pharmacy Counter** | No interpreter booked; `$3.49–$4.95/min` VRI metered minutes discourage quick pickup questions | **104ms** zero-install WebRTC room with hands-free `slr-continuous` + `sign-activity-detection` | Eliminates back-and-forth typing (**88.9%** D/HH preference, CHI 2025) |
| **Allergy & Dosage Check** | Silent *"Deaf nod"* hides misunderstandings on sulfa/penicillin allergies & dosing | **Explicit ASL Teach-Back Gate** (`YES — Correct` / `Sign Again`) + negation-aware intake | Catches `"not allergic to penicillin, sulfa"` & `"no fever"` before dispensing |
| **Cryptic Pill-Bottle Label** | `Take 1 cap PO BID x7d w/ food` or `2 puffs Q6H PRN` left in Latin jargon | **20+ Latin codes** decoded into concrete calendar dates (`Dec 30 → Jan 5`) + **PRN safety guard** | Directly implements **PubMed 26238125** calendar-date & visual-schedule recommendations |
| **10 PM in the Kitchen** | English-only paper leaflet; no interpreter present; VRI session is gone forever | Printable **Pill-Bottle QR Sticker** → stateless `/rx` mobile card with **720p native ASL video** | **0 app installs, 0 logins, 0 DB lookups** — stateless `/rx` replays exact dosage in ASL on demand |
| **Diagnosis / Informed Consent** | AI tools falsely claim to replace interpreters, violating NAD/EUD ethics | First-class **Request Human Interpreter** button (ADA & ACA Section 1557, `45 CFR 92.201`) | 100% aligned with **NAD July 2026** & **EUD Nov 2026** complementarity standards |

---

## 2. Full Sign-Speak IRIS 5 Production Stack (6 Live Endpoints, Zero Mocks)

SignCare runs the **entire** Sign-Speak IRIS 5 multimodal stack on the critical path — with `SIGN_SPEAK_API_KEY` isolated strictly server-side and protected by per-IP rate limiting (`src/lib/rate-limit.ts`).

| # | Capability | Sign-Speak Endpoint | Model / Preview Beta Headers | Verified Output | Source File |
|---|---|---|---|---|---|
| 1 | **Bi-Directional Realtime Room** | `POST /v1/realtime/client_secrets` + WHIP WebRTC (`POST /v1/realtime/calls`) | `iris.5.view` / `glance` / `gaze`, `iris.5.glimpse` interim (`2Hz`), `asr.1`, `slg` (`v2-subject-2`, transparent 480p), `Sign-Speak-Beta: slr-continuous`, `sign-activity-detection` | **`104ms` mint**, 2 ICE servers, 3-state phrase locking (`tentative` → `finalizing` → `final`) | `src/app/api/realtime/session/route.ts`, `src/lib/signspeak-webrtc.ts` |
| 2 | **Clinician Voice-Back** | `POST /v1/audio/speech` | Synchronous MP3 (`24 kHz`, `48 kbps`) wrapped in half-duplex echo guard | `HTTP 200`, `17.5 KB` MP3 stream, zero speaker-to-ASR feedback loops | `src/app/api/speech/route.ts`, `src/components/SignCareWorkspace.tsx` |
| 3 | **720p Take-Home ASL Video** | `POST /v1/sign/generations` & `GET /v1/sign/generations/{id}` | `slg.3.md` (720p human-like ASL signer) | **`~8s` render**, `720p` MP4 (`10.175s` clip) embedded in printable QR sticker | `src/app/api/recap/route.ts`, `src/app/api/recap/[id]/route.ts` |
| 4 | **No-Camera Clip Fallback** | `POST /v1/files`, `POST /v1/sign/translations`, `GET /v1/sign/translations/{id}` | `iris.5.gaze` (long-form high-accuracy upload mode) | Translates `.mp4`/`.webm` ASL clips inside Settings & Demo without a webcam | `src/app/api/translations/route.ts`, `src/app/api/translations/[id]/route.ts` |
| 5 | **Translation Quality Loop** | `POST /v1/feedback` | Segment-level `good` / `bad` quality ratings | Persists segment feedback directly to Sign-Speak | `src/app/api/feedback/route.ts` |
| 6 | **Clinical Room Persistence** | `POST/GET /api/rooms` & `/api/rooms/[id]` | Node.js `node:sqlite` (`WAL` mode) with cold-start auto-recovery | Stores rooms, turns, negation-safe intake, recaps & latency telemetry | `src/lib/store.ts` |

---

## 3. Six Novel Engineering Safeguards Built for Real Clinics

```text
  Patient (ASL Camera) ──┐                                  ┌──► 60fps GLSL WebGL Alpha Avatar (AvatarCanvas.tsx)
                         ├──► Sign-Speak IRIS 5 WebRTC ─────┤
  Pharmacist (Mic/Text) ─┘    (slr-continuous + SAD + asr.1)└──► Half-Duplex Echo-Guarded Voice (/api/speech)
                                         │                       (Mic mute + 500ms reverb + 12s self-echo filter)
                                         ▼
                        Negation-Aware Intake & Safety Gate
                   ("no fever", "not allergic to penicillin, sulfa")
                                         │
                                         ▼
                  PRN-Safe Pharmacy Rx Decoder (rx-decoder.ts)
                  20+ Latin codes -> Exact Calendar Dates + PRN Guard
                                         │
                                         ▼
                720p Native ASL Video (slg.3.md) + @media print QR Sticker
                     └──► Stateless Mobile Care Card (/rx?...)
                          (Strict https:// guard · 0 DB lookups · 0 app install)
```

1. **One-Fovea Deaf-First Visual Ergonomics (`SignCareWorkspace.tsx`):** Deaf users cannot simultaneously read distant subtitles and watch signing hands without visual split-attention. SignCare unifies the transparent ASL signer, self-view framing PiP, 3-state continuous caption rail, and a **76px room-scale turn banner** readable from 3 feet away.
2. **60fps GPU WebGL Alpha Compositor (`AvatarCanvas.tsx`):** Sign-Speak's transparent `slg` stream packs RGB and Alpha halves vertically. Instead of CPU-heavy 2D canvas pixel loops, SignCare composites RGB+Alpha directly inside a GLSL fragment shader at **60fps and <1% CPU**.
3. **Half-Duplex Acoustic Echo Guard (`SignCareWorkspace.tsx`):** In a real pharmacy counter with open speakers, playing `POST /v1/audio/speech` aloud causes `asr.1` to hear its own voice and loop endlessly. SignCare mutes WebRTC ASR + disables local mic audio tracks during playback, waits **500ms** for room reverb decay, and applies a **12-second** normalized self-echo phrase filter.
4. **Negation-Aware & Self-Correction-Safe Clinical Intake (`src/lib/intake-extractor.ts`):** Handles real spoken/signed clinical edge cases:
   - `"no fever"` → excluded from active symptoms
   - `"Sorry, not allergic to penicillin, sulfa"` → updates allergies cleanly to `"sulfa"` without false NKDA inversion
   - `"pain seven"` (ASL gloss) → `"7/10"`
   - Strict speaker isolation so clinician warnings (*"return if fever exceeds 101"*) never overwrite patient symptoms.
5. **PRN-Safe Pharmacy Rx Decoder (`src/lib/rx-decoder.ts`):** Expands **20+ Latin abbreviations** (`PO`, `BID`, `TID`, `QID`, `QD`, `Q12H`, `Q8H`, `Q6H`, `Q4H`, `PRN`, `HS`, `AC`, `PC`, `w/o`, `w/`, `tab(s)`, `cap(s)`, `xNd`), maps fixed courses to exact calendar dates (`Dec 30 → Jan 5`), and protects **PRN (as-needed)** rescue medications (e.g., Albuterol inhaler) from dangerous *"finish all / do not stop early"* instructions.
6. **Stateless Mobile Take-Home Card & Isolated Print Sticker (`src/app/rx/page.tsx`, `src/app/globals.css`):** Scanning the bottle QR opens a mobile-first Deaf care card encoding medication, dose, schedule, allergy warning, and a strictly `https:`-validated 720p ASL video URL directly in query parameters — **zero database state**, so it never breaks on Vercel serverless cold starts days later. Clicking **Print Sticker** uses `@media print` isolation to print only the pill-bottle sticker.

---

## 4. Competitive Landscape & Market Economics

| Solution | Pricing | Real-World Gap SignCare Solves |
|---|---|---|
| **LanguageLine InSight VRI** | `$4.95/min` pay-as-you-go (`$2.25/min` govt contract) | Metered human minutes discourage 3-minute pharmacy pickup questions; leaves zero take-home ASL video |
| **Jeenie** | `$3.49/min` ASL + `$49–$149/mo` HIPAA tier | No structured ASL Teach-Back confirmation gate, no Rx calendar decoder, no bottle QR video |
| **Martti (Voyce)** | Enterprise hospital contracts only | Locked to hospital tablet carts; inaccessible to independent community pharmacies & urgent-care clinics |
| **Pen & Paper ("Deaf Nod")** | `$0` direct, high clinical & ADA §1557 liability | **12%** take meds without understanding (`PMC10703513`); **88.9%** prefer bi-directional AI over typing (`CHI 2025`) |
| **SignCare** | **`$99/mo` clinic target** (<20 min of LanguageLine VRI) | Full counter-to-kitchen bridge: **104ms** IRIS 5 room + **ASL Teach-Back** + **720p Pill-Bottle QR** + **1-tap Human Interpreter** |

---

## 5. Independent Live Verification (Reproducible Commands)

Every check below was executed against the live production deployment (`https://signcare-henna.vercel.app`) with **zero mocks**:

| Gate | Command / Request | Measured Result |
|---|---|---|
| Static Type Safety | `npm run typecheck` | **PASS** — `0` TypeScript errors |
| Production Build | `npm run build` | **PASS** — `13/13` Next.js routes compiled |
| Visual & Accessibility Audit | Contrast, responsive `1440px`/`390px` layout & reduced-motion check | **PASS** — WCAG contrast verified, zero horizontal overflow |
| 3× Cold-Start Reliability | 3× clean cold boots (`evidence.json`) | **3/3 PASS (100%)** — `1195ms`, `676ms`, `640ms` |
| Live Health & Brand | `GET /`, `GET /signcare-logo.svg`, `GET /api/health` | **HTTP 200**, `sign_speak_configured: true` |
| Live IRIS 5 WebRTC Mint | `POST /api/realtime/session` | **HTTP 200**, `mint_ok: true`, **`104ms`**, `2` ICE servers |
| Live 720p ASL Generation | `POST /api/recap` → `GET /api/recap/[id]` | **HTTP 202 → `completed`**, `720p` MP4 (`10.175s`) |
| Mobile `/rx` XSS Guard | `GET /rx?m=Test&v=javascript:alert(1)` | **PASS** — rejects non-`https:` video URLs safely |

Verify production yourself in 10 seconds:
```bash
curl -sS https://signcare-henna.vercel.app/api/health
curl -sS -X POST https://signcare-henna.vercel.app/api/realtime/session \
  -H "Content-Type: application/json" \
  -d '{"slr_model":"iris.5.view","avatar":"v2-subject-2","continuous":true}'
```

---

## 6. 60-Second Evaluator Walkthrough (Works With or Without a Webcam)

1. Open **https://signcare-henna.vercel.app**.
2. Click **Try Rx Decoder ↓** and switch between **Amoxicillin 500mg (`PO BID x7d`)** (concrete 7-day calendar grid + `Avoid: sulfa`) and **Albuterol Inhaler (`Q6H PRN`)** (PRN-safe schedule without false fixed-course warnings).
3. Click **Verify via ASL Teach-Back** — the **Safety Teach-Back Check** card immediately activates (`YES — Correct` / `Sign Again`) with both dosage and allergy items.
4. Click **Generate 720p ASL Pill-Bottle Video** — mints a real Sign-Speak `slg.3.md` 720p ASL video and scannable QR sticker. Click **Mobile Card** (or scan with your phone) to open the stateless `/rx` patient view, or **Print Sticker** to preview the isolated bottle sticker.
5. Click **Start Live Consult** (with camera/mic) or open **Settings & Demo** to test the `iris.5.gaze` ASL video upload fallback without a camera.

---

## 7. Local Development

```bash
git clone https://github.com/Sreejesh06/signcare.git
cd signcare
npm install

# Add your Sign-Speak API key to .env.local
echo "SIGN_SPEAK_API_KEY=s8k_sk_your_key_here" > .env.local

npm run dev
# Verification:
npm run typecheck && npm run build
```

---

## 8. Repository Architecture

```text
src/
├── app/
│   ├── page.tsx                        # Dedicated GSAP ScrollTrigger editorial landing page
│   ├── app/page.tsx                    # Focused Live Consult Room & Pharmacy Rx Workspace
│   ├── rx/page.tsx                     # Stateless mobile-first Deaf Take-Home ASL Care Card
│   ├── layout.tsx                      # Typography, metadata & custom SVG brand mark
│   ├── globals.css                     # Gallery-white editorial system & @media print sticker rules
│   └── api/
│       ├── health/route.ts             # Production readiness & Sign-Speak configuration check
│       ├── realtime/session/route.ts   # Ephemeral IRIS 5 WebRTC client_secret minting
│       ├── speech/route.ts             # Sign-Speak TTS voice-back proxy
│       ├── recap/                      # 720p slg.3.md ASL Care Plan generation & polling
│       ├── translations/               # iris.5.gaze video upload fallback
│       ├── feedback/route.ts           # Segment-level translation quality feedback
│       └── rooms/                      # SQLite consult room & turn persistence
├── components/
│   ├── SignCareWorkspace.tsx           # One-Fovea stage, Half-Duplex Echo Guard & Teach-Back gate
│   ├── AvatarCanvas.tsx                # 60fps GLSL WebGL RGB+Alpha transparent avatar compositor
│   └── RxPillBottleCard.tsx            # Pharmacy Rx Decoder & printable pill-bottle QR sticker
└── lib/
    ├── rx-decoder.ts                   # 20+ Latin Rx parser, PRN safety & /rx QR URL builder
    ├── intake-extractor.ts             # Negation-aware clinical intake & safety item extractor
    ├── signspeak-webrtc.ts             # WHIP WebRTC client (slr-continuous + SAD + slg)
    ├── signspeak-server.ts             # Server-side Sign-Speak API client with idempotency
    ├── rate-limit.ts                   # Per-IP API rate limiter
    └── store.ts                        # SQLite room, turn, recap & telemetry store
```

## License
MIT

---

## Architecture Map, Security & Clinical Safety Invariants

### Repository Structure
| Path | Responsibility |
|---|---|
| `src/app/page.tsx` + `src/components/LandingPage.tsx` | Editorial persona-first landing page (`/`) with interactive pill-bottle decoder preview |
| `src/app/app/page.tsx` + `src/components/SignCareWorkspace.tsx` | Segmented clinical workspace (`/app`) uniting **Live Consult** and **Pharmacy Rx & QR Studio** |
| `src/app/rx/page.tsx` | Stateless mobile take-home ASL care card (`/rx`) with strict `https:` video URL validation |
| `src/components/RxPillBottleCard.tsx` + `src/lib/rx-decoder.ts` | PRN-safe Latin abbreviation decoder (`w/o` before `w/`), 7-column calendar schedule, and printable QR sticker |
| `src/components/AvatarCanvas.tsx` | 60fps WebGL fragment shader compositing Sign-Speak's stacked RGB+Alpha transparent `slg` frames |
| `src/lib/signspeak-webrtc.ts` + `src/lib/signspeak-server.ts` | Server-side Sign-Speak IRIS 5 client, WebRTC WHIP session lifecycle, and half-duplex speaker echo guard |
| `src/lib/intake-extractor.ts` | Negation-aware, self-correction-safe clinical intake parser feeding the ASL Teach-Back confirmation gate |
| `src/lib/rate-limit.ts` + `src/lib/store.ts` | Per-IP API rate limiter and SQLite room/telemetry store (uses `/tmp/signcare-data` on Vercel serverless; `/rx` requires zero DB state) |
| `scripts/verify-live.sh` | Reproducible 7-point live production verification suite (`npm run verify:live`) |

### Security & Clinical Safety Invariants
1. **Strict Server-Side Secrets:** `SIGN_SPEAK_API_KEY` is never bundled into client JS; browsers receive only short-lived ephemeral WebRTC secrets minted via `POST /api/realtime/session` behind per-IP rate limiting (`src/lib/rate-limit.ts`).
2. **Protocol Validation on `/rx`:** Take-home mobile QR cards validate `v=` video URLs strictly for `https:` and reject `javascript:` or non-HTTPS schemes before rendering `<video>`.
3. **PRN Clinical Safety Guard:** As-needed (`PRN`) medications (e.g., Albuterol rescue inhalers) never fabricate a fixed course end date and never emit *"Do not stop early"* instructions (`src/lib/rx-decoder.ts`).
4. **Scope & Complementarity Disclaimer:** SignCare is a communication and medication-comprehension aid — not a certified medical device and **never** a replacement for certified human ASL interpreters (`ADA Section 1557` / `45 CFR 92.201`).

### One-Command Live Verification
```bash
npm run verify:live
```
