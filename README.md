# SignCare — Pharmacy Counter & Take-Home ASL Safety Bridge

[![Live Production](https://img.shields.io/badge/Live%20App-signcare--henna.vercel.app-141413?style=flat-square)](https://signcare-henna.vercel.app)
[![Sign-Speak IRIS 5](https://img.shields.io/badge/Powered%20by-Sign--Speak%20IRIS%205-0F766E?style=flat-square)](https://www.sign-speak.com)
[![Next.js 15](https://img.shields.io/badge/Next.js-15.5-141413?style=flat-square)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-141413?style=flat-square)](https://www.typescriptlang.org)

**Live Production App:** https://signcare-henna.vercel.app  
**Live Mobile Take-Home QR Card Example:** [Open `/rx` Amoxicillin 500mg Mobile Card](https://signcare-henna.vercel.app/rx?m=Amoxicillin+500mg&dose=Take+1+capsule&freq=Morning+and+Evening&start=Dec+30&end=Jan+5&food=Take+with+food&allergy=sulfa)  
**Health & Live Config Check:** https://signcare-henna.vercel.app/api/health

SignCare is a zero-install, bi-directional American Sign Language (ASL) safety bridge built on **Sign-Speak IRIS 5** for the unserved moments **after** certified human interpreters leave: the **3-minute pharmacy pickup counter** and **10 PM in a patient's kitchen** staring at cryptic prescription labels (`Take 1 cap PO BID x7d w/ food`).

---

## 1. The Clinical Problem & Deaf-First Ethics

Nobody books a certified ASL interpreter for a 3-minute pharmacy pickup, and no interpreter is standing in a patient's kitchen at 10 PM.

- **12% of Deaf ASL pharmacy users** reported actively taking prescription medications without understanding them (*Health Literacy Research and Practice*, **PMC10703513**).
- Deaf care center medication-safety research (**PubMed 26238125**) traced preventable dosing errors to abstract durations (*"twice daily for 7 days"*), Latin pharmacy abbreviations (`PO`, `BID`, `TID`, `Q6H`, `PRN`, `PC`), and dense written English discharge sheets — recommending **concrete calendar dates**, **visual daily schedules**, and **signed Teach-Back** to replace the silent *"Deaf nod."*
- **Human Interpreters Stay First:** Explicitly aligned with the **National Association of the Deaf (NAD, July 2026)**, **European Union of the Deaf (EUD, Nov 2026)**, and **ADA / Section 1557**. SignCare never replaces certified human interpreters in diagnosis or informed consent — it includes a first-class **Request Human Interpreter** control and focuses strictly on the unserved counter and take-home gap.

---

## 2. Core Innovations & Engineering Architecture

```text
  Patient (ASL Camera) ──┐                                  ┌──► 60fps WebGL Alpha Avatar (AvatarCanvas.tsx)
                         ├──► Sign-Speak IRIS 5 WebRTC ─────┤
  Pharmacist (Mic/Text) ─┘    (slr-continuous + SAD + asr.1)└──► Half-Duplex Echo-Guarded Voice (/api/speech)
                                         │
                                         ▼
                        Negation-Aware Intake & Safety Gate
                          (ASL Teach-Back Confirmation UI)
                                         │
                                         ▼
                  PRN-Safe Pharmacy Rx Decoder (rx-decoder.ts)
                  PO BID x7d -> Exact Calendar Dates + 7-Day Grid
                                         │
                                         ▼
                720p Native ASL Video (slg.3.md) + Printable QR Sticker
                     └──► Stateless Mobile Care Card (/rx?...)
                          (Zero DB dependency · Zero app install)
```

### Key Technical Highlights
1. **One-Fovea Deaf-First Clinical Stage (`src/components/SignCareWorkspace.tsx`):** Eliminates visual split-attention by anchoring the transparent ASL signer, self-view framing PiP, 3-state continuous caption rail (`tentative` → `finalizing` → `final`), and a 76px room-scale turn banner readable from 3 feet away.
2. **60fps GPU WebGL Alpha Compositor (`src/components/AvatarCanvas.tsx`):** Decodes Sign-Speak's stacked RGB+Alpha transparent `slg` video frames directly in a GLSL fragment shader at <1% CPU.
3. **Half-Duplex Acoustic Echo Guard (`src/components/SignCareWorkspace.tsx`):** Prevents real clinic/pharmacy speakers from triggering feedback loops by muting `asr.1` + disabling local mic tracks during `POST /v1/audio/speech` playback, followed by a 500ms room-reverb cooldown and a 12-second normalized self-echo filter.
4. **ASL Teach-Back Safety Gate (`src/lib/intake-extractor.ts`, `SignCareWorkspace.tsx`):** Negation-aware and self-correction-safe extraction (`"no fever"`, `"not allergic to penicillin, sulfa"`, `"pain seven" -> 7/10`) plus direct triggers from the Pharmacy Rx Bridge require explicit patient confirmation (`YES — Correct` / `Sign Again`) before saving.
5. **PRN-Safe Pharmacy Rx Decoder (`src/lib/rx-decoder.ts`):** Expands 20+ Latin pharmacy abbreviations (`PO`, `BID`, `TID`, `QID`, `Q6H`, `PRN`, `HS`, `AC`, `PC`, `w/o`, `w/`, `xNd`), converts fixed courses into exact calendar dates (`Dec 30 → Jan 5`), and protects **as-needed (`PRN`)** prescriptions (e.g., rescue inhalers) from misleading fixed-course advice.
6. **Stateless Mobile Take-Home Care Card & Print Sticker (`src/app/rx/page.tsx`, `src/components/RxPillBottleCard.tsx`):** Generates a 720p Sign-Speak `slg.3.md` ASL video and mints a printable (`@media print` isolated) pill-bottle QR sticker pointing to `/rx?...`. Because `/rx` is fully stateless with strict `https:` URL validation, it **never 404s on serverless cold starts** when scanned days later at 10 PM.

---

## 3. Sign-Speak IRIS 5 API Integration Matrix

All Sign-Speak API calls run strictly server-side (`SIGN_SPEAK_API_KEY` never exposed to the browser) with per-IP rate limiting (`src/lib/rate-limit.ts`).

| Capability | Sign-Speak Endpoint | Model / Beta Headers | Implementation |
|---|---|---|---|
| **Bi-Directional Live Room** | `POST /v1/realtime/client_secrets` + WebRTC WHIP (`POST /v1/realtime/calls`) | `iris.5.view` / `glance` / `gaze`, `iris.5.glimpse` interim, `asr.1`, `slg` (`v2-subject-2`), `Sign-Speak-Beta: slr-continuous`, `sign-activity-detection` | `src/app/api/realtime/session/route.ts`, `src/lib/signspeak-webrtc.ts` |
| **Voice-Back for Clinician** | `POST /v1/audio/speech` | Synchronous MP3 stream with half-duplex echo guard | `src/app/api/speech/route.ts` |
| **720p Take-Home ASL Video** | `POST /v1/sign/generations` & `GET /v1/sign/generations/{id}` | `slg.3.md` (720p human-like ASL signer) | `src/app/api/recap/route.ts`, `src/app/api/recap/[id]/route.ts` |
| **No-Camera Clip Fallback** | `POST /v1/files`, `POST /v1/sign/translations`, `GET /v1/sign/translations/{id}` | `iris.5.gaze` (long-form high-accuracy upload mode) | `src/app/api/translations/route.ts`, `src/app/api/translations/[id]/route.ts` |
| **Translation Quality Loop** | `POST /v1/feedback` | Segment-level thumbs up/down feedback | `src/app/api/feedback/route.ts` |

---

## 4. Live Production Verification Evidence

Verified directly against live production (`https://signcare-henna.vercel.app`) with real Sign-Speak API credentials:

| Check | Endpoint / Command | Observed Result |
|---|---|---|
| TypeScript Check | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| Production Build | `npm run build` (`next build`) | **PASS** (12/12 routes built) |
| Live Home & Brand | `GET /` & `GET /signcare-logo.svg` | **HTTP 200** |
| Live Health & Key | `GET /api/health` | **HTTP 200**, `sign_speak_configured: true` |
| Live IRIS 5 WebRTC Mint | `POST /api/realtime/session` | **HTTP 200**, `mint_ok: true`, **104ms**, 2 ICE servers |
| Mobile QR Care Card | `GET /rx?m=Amoxicillin+500mg...` | **HTTP 200**, renders dates + allergy alert; blocks `javascript:` URLs |

---

## 5. 60-Second Evaluator Walkthrough (Works With or Without Webcam)

1. Open **https://signcare-henna.vercel.app**.
2. Click **Try Rx Decoder ↓** and toggle between **Amoxicillin 500mg (`PO BID x7d`)** (fixed 7-day calendar grid + sulfa allergy tag) and **Albuterol Inhaler (`Q6H PRN`)** (PRN safety schedule).
3. Click **Verify via ASL Teach-Back** to trigger the Safety Teach-Back Confirmation gate (`YES — Correct` / `Sign Again`).
4. Click **Generate 720p ASL Pill-Bottle Video** to mint a live Sign-Speak `slg.3.md` video and scannable QR sticker — then click **Mobile Card** (or scan with your phone) to open the stateless `/rx` patient card, or **Print Sticker** to preview the isolated bottle sticker.
5. Click **Start Live Consult** (with camera/mic) or open **Settings & Demo** to test the `iris.5.gaze` ASL video upload fallback without a camera.

---

## 6. Local Development

```bash
npm install
# Create .env.local with your Sign-Speak API key:
# SIGN_SPEAK_API_KEY=s8k_sk_...
npm run dev
```

Run checks:
```bash
npm run typecheck
npm run build
```

---

## 7. Project Structure

```text
src/
├── app/
│   ├── page.tsx                        # Editorial landing & live SignCare workspace
│   ├── rx/page.tsx                     # Stateless mobile-first Deaf Take-Home ASL Care Card
│   ├── layout.tsx                      # Typography, metadata & SVG icon
│   ├── globals.css                     # Gallery-white editorial system & @media print sticker styles
│   └── api/
│       ├── health/route.ts             # Production readiness & Sign-Speak config check
│       ├── realtime/session/route.ts   # Ephemeral IRIS 5 WebRTC client_secret minting
│       ├── speech/route.ts             # Sign-Speak TTS voice-back proxy
│       ├── recap/                      # 720p slg.3.md ASL Care Plan generation & polling
│       ├── translations/               # iris.5.gaze video upload fallback
│       ├── feedback/route.ts           # Segment-level translation feedback
│       └── rooms/                      # Consult room & turn persistence
├── components/
│   ├── SignCareWorkspace.tsx           # One-Fovea stage, Echo Guard & Teach-Back gate
│   ├── AvatarCanvas.tsx                # 60fps WebGL RGB+Alpha transparent avatar shader
│   └── RxPillBottleCard.tsx            # Pharmacy Rx Decoder & printable QR sticker
└── lib/
    ├── rx-decoder.ts                   # Latin Rx parser, PRN safety & /rx QR URL builder
    ├── intake-extractor.ts             # Negation-aware clinical intake & safety items
    ├── signspeak-webrtc.ts             # WHIP WebRTC client (slr-continuous + SAD + slg)
    ├── signspeak-server.ts             # Server-side Sign-Speak API client
    ├── rate-limit.ts                   # Per-IP API rate limiter
    └── store.ts                        # SQLite room/turn/recap store
```

## License
MIT
