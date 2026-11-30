# 🧭 Scholarship Compass

A hybrid-AI scholarship copilot for Indonesian students who want to study
abroad — built with **Firebase AI Logic** for
[#BuildHybridAI 2026](https://firebasehybridaihackathon.devpost.com/)
(Google / Firebase × Devpost).

**The idea:** matching should be instant, private and offline-capable, while
deep planning deserves the full power of the cloud. Scholarship Compass does
both in one app, and shows you *where* every answer was computed.

- **On-device (Gemini Nano, `PREFER_ON_DEVICE`)** — instant Top-5 scholarship
  matches from a local dataset + short factual Q&A. Private, no data leaves
  the device.
- **Cloud (Gemini, `ONLY_IN_CLOUD` / `PREFER_IN_CLOUD`)** — deep application
  plans (month-by-month timeline, document checklist, essay outline) and
  long/complex questions.
- **Visible routing badges** — every answer is labelled
  “Answered on-device · Gemini Nano” or “Answered in cloud · Gemini”, with
  response time. That badge is read from the SDK's `response.inferenceSource`,
  not assumed.

## Features

1. **Profile** — degree level (S1/S2/S3), field, GPA band, English test +
   score, budget, dream destinations. Stored only in `localStorage`.
2. **Find matches** — Top 5 scholarships + one-sentence reason each,
   as structured JSON from the on-device model.
3. **Build my plan** — pick a matched scholarship; the cloud model returns a
   6-month timeline, an 8-item document checklist and a 3-point essay outline.
4. **Ask Compass** — short factual questions go on-device, long/complex ones
   go to the cloud (see “Routing rules” below).
5. **Hybrid engine status panel** — Firebase config state, on-device model
   availability (`LanguageModel.availability()`), model download progress,
   active backend. “Initialize on-device model” calls
   `initializeDeviceModel()` from a user click, as Chrome requires.
6. **Scholarship directory** — 14 real government-funded scholarships with
   official-site links (filterable by level).

## Tech stack

- Vite 8 + TypeScript (vanilla, no heavy framework)
- Firebase JS SDK **13.4.0** (`firebase/app`, `firebase/app-check`,
  `firebase/ai`) — all AI inference goes through Firebase AI Logic only.
  No direct Gemini REST calls, no API keys in code.
- Cloud model: `gemini-2.5-flash` via the **Gemini Developer API** backend
  (free, no billing). Vertex AI is not used.
- Tests: Vitest. No Firestore / Auth / Remote Config (out of scope).

## Hybrid architecture

```
User profile + local dataset (14 real scholarships)
        │
        ├─ Find matches ──► PREFER_ON_DEVICE ──► Gemini Nano (on-device)
        │                  └─ fallback: cloud Gemini
        │                  └─ fallback: deterministic local ranking
        │                     (labelled "Local match", never shown as AI)
        │
        ├─ Ask ──► short & factual ──► PREFER_ON_DEVICE (Gemini Nano)
        │        └─ long / complex ──► PREFER_IN_CLOUD (cloud Gemini)
        │
        └─ Build my plan ──► ONLY_IN_CLOUD ──► cloud Gemini
                             (timeline + checklist + essay outline)

Every response carries response.inferenceSource → the UI badge shows
the true source: "Answered on-device · Gemini Nano" / "Answered in cloud · Gemini".
```

### Routing rules (`src/lib/routing.ts`, unit-tested)

| Input | Route |
|---|---|
| Ask, ≤ 140 chars, no complex keywords | On-device |
| Ask, > 140 chars, or contains compare / plan / timeline / essay / strategy / in-depth / step-by-step | Cloud |
| Find matches | `PREFER_ON_DEVICE` |
| Build my plan | `ONLY_IN_CLOUD` |

### Project layout

```
app/
├── index.html                  # UI shell (all English, per submission rules)
├── src/
│   ├── main.ts                 # UI wiring, rendering, badges
│   ├── style.css
│   ├── ai.ts                   # Firebase AI Logic layer (only AI entry point)
│   ├── firebase-config.ts      # real Firebase config (project scholarship-compass-e5329)
│   ├── data/scholarships.ts    # 14 verified scholarships (public facts)
│   └── lib/routing.ts          # pure routing / prompts / parsers / local matcher
├── tests/routing.test.ts       # vitest unit tests
└── BUILD-REPORT.md             # build + test results, limits (in the work folder)
```

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # vitest unit tests
npm run build      # typecheck + production build
npm run preview    # serve the production build on :4173
```

**On-device inference needs:** Chrome desktop 139+ with the Prompt API
flag enabled (`chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`).
Without it, the status panel honestly reports “Not supported / Unavailable”
and matching uses the transparent local ranking until Firebase is configured.

## Firebase setup (already done — this is the record)

> The app ships with the **real** Firebase config for project
> `scholarship-compass-e5329` ("Scholarship Compass", Spark plan, free) in
> `src/firebase-config.ts`. Firebase AI Logic is active with the
> **Gemini Developer API** backend. To recreate this setup from scratch:

1. Create a Firebase project (Spark plan, free) in the
   [Firebase console](https://console.firebase.google.com/).
2. Go to **AI Services → AI Logic → Get started** and choose the
   **Gemini Developer API** backend (free, no billing).
3. Register a Web app in Project settings and copy its `firebaseConfig`.
4. Paste it into `src/firebase-config.ts`, replacing every `YOUR_...` value.
   All config use in the app goes through that file only.
5. **App Check** (required by the hackathon; a debug token is accepted for
   submission):
   - Local dev: the app sets `FIREBASE_APPCHECK_DEBUG_TOKEN = true` on
     localhost, which prints a debug token in the console — register it in
     Firebase console → App Check → Manage debug tokens. **Never commit a
     debug token.**
   - Production: add a reCAPTCHA v3 site key as `recaptchaV3SiteKey` in
     `src/firebase-config.ts` (free), **or** leave App Check unenforced for
     AI Logic in the console. If no site key is set, the app logs a warning
     and skips App Check rather than failing.
   - ⚠️ Current console state (24 Nov 2026): AI Logic enforcement is **on**
     ("Basic — Enforced") while the web app is **not** registered for App
     Check, so cloud calls currently fail with
     `[401 Unauthorized] Firebase App Check token is invalid`. Fix by
     registering the localhost debug token (for local testing) or adding a
     reCAPTCHA v3 site key + registering the app (for production).
6. Rebuild and test: `npm run build && npm run preview`.

## Deploy (GitHub Pages)

Push to the public repo `wayangprint/scholarship-compass` (Apache-2.0).
The included workflow (`.github/workflows/deploy.yml`) builds the app and
publishes `dist/` to GitHub Pages on every push to `main`. The Vite `base`
is `/scholarship-compass/`, so the hosted URL is
`https://wayangprint.github.io/scholarship-compass/`.

## Dataset sources

14 real, government-funded scholarships. Funding, level and coverage are
published programme facts; `window` is a **typical annual application
window** (e.g. “Aug–Oct”), never a specific 2027 deadline — exact dates
change every cycle and the app tells users to verify on the official site.

| Scholarship | Official source |
|---|---|
| LPDP Scholarship | https://lpdp.kemenkeu.go.id |
| Chevening Scholarship | https://www.chevening.org/scholarships/ |
| Japanese Government (MEXT) Scholarship | https://www.mext.go.jp/en/ |
| DAAD EPOS | https://www.daad.de/en/ |
| Australia Awards Scholarship | https://www.australiaawards.gov.au/ |
| Fulbright Foreign Student Program (AMINEF) | https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/ |
| Erasmus Mundus Joint Masters | https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters |
| Global Korea Scholarship (GKS) | https://www.studyinkorea.go.kr/ko/plan/scholarship.do |
| Türkiye Burslari | https://www.turkiyeburslari.gov.tr/ |
| Chinese Government Scholarship (CSC) | https://www.campuschina.org/ |
| Brunei Darussalam Government Scholarship (BDGS) | https://www.mfa.gov.bn/ |
| Manaaki New Zealand Scholarship | https://www.nzscholarships.govt.nz/ |
| SI Scholarship for Global Professionals | https://si.se/en/apply/scholarships/ |
| France Excellence Eiffel Scholarship | https://www.campusfrance.org/en/ |

Verified by web search on 22 Nov 2026. This app is not affiliated with any
scholarship provider. Always confirm deadlines and eligibility on the
official website before applying.

## Hackathon submission notes

- **#BuildHybridAI 2026** — submit by **30 Nov 2026 14:00 PT
  (1 Dec 2026 05:00 WIB)** via Devpost, with a public repo (this one),
  a ≤ 3-minute public YouTube demo video, and a hosted URL.
- Firebase AI Logic is imported **and** called at runtime (`src/ai.ts`):
  `getAI` + `GoogleAIBackend`, `getGenerativeModel` with `InferenceMode`,
  `initializeDeviceModel()` from a click handler, `generateContent()`.
- No production API keys, secrets, commercial data or PII in this repo.

## License

Apache License 2.0 — see [LICENSE](LICENSE). Copyright 2026 Wahyu
(wayangprint).
