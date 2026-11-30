# BUILD REPORT — Scholarship Compass (#BuildHybridAI 2026)

Built: 22 Nov 2026, ~11:40–12:00 WIB (VM time 04:40–05:00 UTC).
Builder: subagent (Muse). Location:
`~/workspace/superteam-raenest/buildhybridai-2026/app/`
(repo to be pushed to `wayangprint/scholarship-compass` once created).

## What was built

Vite 8 + TypeScript vanilla web app, Firebase JS SDK **13.4.0**
(`firebase/ai` — the Firebase AI Logic module; `getAI` +
`GoogleAIBackend`, `getGenerativeModel` with `InferenceMode`,
`model.initializeDeviceModel()`, `generateContent()`,
`response.inferenceSource` for the routing badge).

- **Profile form** (localStorage only): level, field, GPA band, English
  test + score, budget, dream destinations.
- **Find matches** (`PREFER_ON_DEVICE`): Top 5 + one-sentence reason,
  structured JSON, badge from `response.inferenceSource`.
- **Build my plan** (`ONLY_IN_CLOUD`): 6-month timeline, document
  checklist, 3-point essay outline.
- **Ask Compass**: short factual → on-device; long/complex →
  `PREFER_IN_CLOUD`. Routing rules live in `src/lib/routing.ts`.
- **Status panel**: Firebase config state, on-device availability via
  `LanguageModel.availability()`, download progress, active backend,
  “Initialize on-device model” button (click handler only).
- **Dataset**: 14 real government-funded scholarships
  (`src/data/scholarships.ts`), verified by web search 22 Nov 2026
  against official programme sites. Windows are typical annual
  patterns only (e.g. “Aug–Oct”) — no specific 2027 dates anywhere.
- **Demo-without-cloud mode**: with the placeholder config, Match uses
  a deterministic local ranking labelled “Local match · no AI model
  available”, Plan shows a generic template labelled
  “Template · not AI-generated”, Ask shows which route it *would* take.
  Nothing is ever presented as AI output when no model answered.
- README (architecture, run/config/deploy, dataset sources),
  Apache-2.0 LICENSE (+ NOTICE), `.gitignore` (node_modules, dist,
  `.env*`), GitHub Pages deploy workflow (`.github/workflows/deploy.yml`).

## Commands & results

| Command | Result |
|---|---|
| `npm install firebase@latest vite@latest` + dev `typescript vitest` | firebase **13.4.0**, vite **8.3.8**, typescript **7.0.2**, vitest **5.1.1** (install took ~2m45s; no errors) |
| `npm test` | **20/20 tests pass** (`tests/routing.test.ts`: routing, prompt builders, JSON parsers, local matcher, dataset integrity) |
| `npm run build` (`tsc --noEmit && vite build`) | ✅ Passes. `dist/index.html` 8.93 kB; JS 96.83 kB (gzip 31.10 kB); CSS 3.30 kB |
| `npm run preview` (port 4173) | ✅ Serves at `http://127.0.0.1:4173/scholarship-compass/` (HTTP 200) |

## Visual / interaction check (headless Chromium)

- Runtime Chromium `/opt/meta-chromium/chrome` **cannot start on this
  VM** (“Hatch WebGL domain policy is required for browser startup”).
  Used the proven workaround from TOOLS.md: the Remotion headless
  shell `~/workspace/tools/remotion-headless-shell/chrome-headless-shell`
  (HeadlessChrome 157.0.8080.0) via CDP (Node built-in WebSocket).
- Real-browser probe results (all via CDP clicks, not static HTML):
  - Status panel: “Not configured — demo mode”; on-device model:
    **“Downloadable (not yet downloaded)”** — i.e. the Prompt API
    *is* present in this Chrome build.
  - “Find matches” → 5 cards, badge “Local match · no AI model
    available”, plan dropdown populated with 5 options, button enabled.
  - “Build my plan” → 3 cards (timeline 6 items, checklist 8 items,
    essay outline), badge “Template · not AI-generated”.
  - Ask “What is LPDP?” → routing preview badge
    “Would route: on-device · Firebase not configured”.
  - **Console errors: 0.**
  - Overflow probe: 1280px and 390px — `scrollWidth == innerWidth`,
    no clipped leaf elements.
- Screenshots (in `../screenshots/`):
  `desktop-full.png` (1280px, full page after interactions),
  `mobile-390.png` (narrow layout, single column, no clipped text).
  Reviewed visually: layout clean, all text readable, no overlap
  except one crowding issue (fixed, see below).

## Bug found & fixed during verification

1. **Local matcher confused the United States with the United Kingdom.**
   The destination check matched on the country's first word, so
   “United” gave Fulbright (USA) a destination bonus for a UK profile
   and it ranked #1. Fixed: full-string country match only; added a
   regression test (UK profile → Chevening first, Fulbright absent from
   Top 5; US profile → Fulbright first). Also fixed a second latent
   bug in the same function: `parseFloat("80% / top 20%")` (= 80) was
   wrongly applied as a 4.00-scale GPA minimum for GKS — now only
   values ≤ 4.2 count as GPA minima.
2. **Test string 1 char short of the routing threshold** (139 vs 140
   chars) — lengthened the test question instead of changing the rule.
3. **TypeScript errors on first build** (5): `route` type mismatch in
   `generateAnswer`, missing `vite/client` types for the CSS import,
   `InferenceSourceLabel` “unknown” not handled by `badge()`,
   `defineConfig` imported from `vite` instead of `vitest/config`.
   All fixed; `tsc --noEmit` now clean.
4. **Crowded “Official site ↗” link + “Build plan” button** in match
   cards (seen in screenshot) — added top margins in CSS.

## Limitations — NOT yet tested (honest status)

- **Live AI paths — TESTED 24 Nov 2026, BLOCKED (see new section below).**
  Real `firebaseConfig` pasted into `src/firebase-config.ts` on 24 Nov
  (project `scholarship-compass-e5329`, AI Logic + Gemini Developer API).
  Status panel reports "Configured ✓". But: (a) cloud calls fail with
  `[401 Unauthorized] Firebase App Check token is invalid` because AI Logic
  enforcement is on while the web app is not registered for App Check —
  needs a console action (register the debug token, or add reCAPTCHA v3);
  (b) on-device inference cannot be verified in this VM at all — the
  headless Chromium shell has no real Gemini Nano (its Prompt API is an
  echo stub). Both are environment/console blockers, not app bugs; the app
  falls back honestly (local ranking / template / routing preview).
- **App Check debug flow** (`FIREBASE_APPCHECK_DEBUG_TOKEN`) is
  implemented per the brief but untested live (no console project yet).
  Deviation noted: when no reCAPTCHA v3 site key is configured AND the
  host is not localhost, the app **skips** `initializeAppCheck`
  (with a console warning) instead of initialising it — the SDK
  requires a provider object, so initialising without one is not
  possible; README documents the unenforce-in-console alternative.
- **Dataset fine print**: the Eiffel allowance figures (€1,181
  master / €1,800 PhD) and the BDGS typical window (Dec–Feb) come
  from general programme knowledge, not from a verbatim official page
  in this session — re-verify both on the official sites before the
  demo video. All other entries were verified against official pages
  on 22 Nov 2026.
- **GitHub Pages workflow untested** (no repo yet — must not be
  created by the builder). `vite.config.ts` base is
  `/scholarship-compass/` for the project site.
- **No secrets in the repo**: `grep` checked — only the `YOUR_...`
  placeholders and explanatory comments mention keys/tokens. No
  `.env`, no debug token, no service account. `node_modules/` (308 MB)
  and `dist/` are git-ignored and not part of the repo payload.

## Still needed from a human / coordinator (browser)

1. ~~Create the Firebase project + AI Logic Get started (Gemini
   Developer API) + App Check → paste real `firebaseConfig` into
   `src/firebase-config.ts`, then re-run build + the CDP probe and
   confirm the on-device badge appears in Chrome 139+.~~ DONE 24 Nov
   2026 (config pasted, build + probe re-run — see live-test section
   below). Remaining: **fix App Check** (register the localhost debug
   token printed in the console, or add a reCAPTCHA v3 site key +
   register the app, or unenforce AI Logic) so cloud calls stop
   returning 401; then re-run the probe and record the demo video.
2. ~~Create public GitHub repo `wayangprint/scholarship-compass`,
   push `app/`, enable Pages.~~ PARTLY DONE 24 Nov 2026 (repo created
   via device browser). CORRECTION 24 Nov ~12:10 WIB: `app/` was
   NEVER pushed — verified via GitHub API + connector: repo has
   exactly 1 commit ("Initial commit", 04:46Z, empty README.md only),
   1 branch (`main`), size 0 KB. The push failed 403 (GitHub App
   installation does not include this repo). Manifest re-verified
   24 Nov ~12:05: 18 files, all present, 211,921 bytes on disk
   (manifest says 209,754 — the difference is BUILD-REPORT.md growing
   since the manifest was made). Next: add the repo to the GitHub App
   installation via browser, re-run push-files with the manifest,
   then enable Pages.
3. Record the ≤ 3-minute YouTube demo + submit on Devpost before
   **1 Dec 2026 05:00 WIB**. BLOCKED on the App Check fix (item 1):
   the video must show real AI answers + routing badges, which the
   current 401 prevents. Narration script + recorder are prepared
   (see `../video/`); record as soon as the probe passes.

---

# LIVE TEST WITH REAL FIREBASE CONFIG — 24 Nov 2026 (~11:40–12:20 WIB)

Coordinator run. Real config pasted into `src/firebase-config.ts`
(project `scholarship-compass-e5329`, Spark; AI Logic + Gemini
Developer API; web app "Scholarship Compass Web"). `npm test` still
**20/20**, `npm run build` still passes (tsc + vite). Probe:
`probe-live.mjs` (CDP via the Remotion headless shell, Chromium
157.0.8080.0) against `vite preview` on 127.0.0.1:4173. Full machine
log: `../probe-live-report.json`; screenshots: `../screenshots-live/`.

## What the probe proved

| Check | Result |
|---|---|
| Status panel | "Configured ✓"; on-device "Downloadable (not yet downloaded)"; `LanguageModel.availability()` = `"downloadable"` |
| `npm test` / `npm run build` after config | 20/20, build passes |
| Find matches (fallback) | 5 cards render, plan dropdown populated, badge "Local match · no AI model available" — honest fallback works |
| Console errors / exceptions | **0 / 0** |
| Mobile 390px | `scrollWidth == innerWidth` (390), no overflow |
| Dataset facts re-verified 24 Nov | Eiffel €1,181/mo master / €1,800/mo PhD (Campus France via Mastersportal + others); BDGS window 15 Dec–15 Feb (2026/2027 call) — both match the dataset |

## Blockers found (exact errors)

1. **Cloud AI — App Check 401 (STOPPED here per brief).** "Build my
   plan" (`ONLY_IN_CLOUD`, gemini-2.5-flash) fails with:
   > `AI: Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/scholarship-compass-e5329/models/gemini-2.5-flash:generateContent: [401 Unauthorized] Firebase App Check token is invalid. (AI/fetch-error)`
   Console warning: `@firebase/ai: Unable to obtain a valid App Check
   token: AppCheck: Fetch server returned an HTTP error status. HTTP
   status: 403. (appCheck/fetch-status-error).` Cause: AI Logic
   enforcement is "Basic — Enforced" in the console, but the web app
   is "Not registered" for App Check and the localhost debug token
   printed by the SDK is not registered. Fix (console, human):
   register that debug token under App Check → Manage debug tokens
   (localhost testing), or add a reCAPTCHA v3 site key + register the
   app (production), or unenforce AI Logic. **The debug token value
   is NOT recorded in this report or the repo** (it is a secret; it
   appears only in the probe's console log).
2. **On-device AI — cannot be verified in this VM.** The headless
   shell is Chromium, not Google Chrome: its Prompt API is an echo
   stub — `LanguageModel.create()` + `prompt("Say hello.")` returns
   *"On-device model is not available in Chromium, this API is just
   echoing back the input"*. Any prompt ≳1000 chars fails with
   "The input is too large." (the stub's limit, not the real Nano
   limit). So "Find matches" and "Ask Compass" (on-device route) fail
   in this VM with `AI matching failed (The input is too large.)` /
   `Could not get an answer: The input is too large.` — an
   environment limit, NOT an app bug: the real Gemini Nano only ships
   in full Google Chrome. Verify the on-device badge in real Chrome
   (e.g. the daily PC) after the App Check fix; the app code path
   (`getGenerativeModel` + `PREFER_ON_DEVICE` + `inferenceSource`
   badge) follows the SDK exactly.
   - Real Chrome 158 was installed in the VM
   (`google-chrome-stable 158.0.8127.88`) and re-probed: Nano is
   still **unavailable** — `LanguageModel.availability()` returns
   `"unavailable"` at load and after init (init itself reports
   "Ready ✓" in 0 s, which the app no longer trusts — see fix #4
   above). An 8-minute idle watch with the
   `optimization-guide-on-device-model` lab flag set to "Enabled
   BypassPerfRequirements" (`probe-nano-availability.mjs`) never
   moved off `"unavailable"`. Conclusion: **Gemini Nano cannot run
   in this VM at all** (likely the headless/shared-CPU environment
   fails Chrome's device checks even with the bypass). On-device
   verification + the on-device part of the demo video MUST be done
   in real Chrome on a capable machine (daily PC via device
   browser).
4. **Status-panel honesty fix (24 Nov, after the real-Chrome probe).**
   The init button handler hard-set "Available ✓" whenever
   `initializeDeviceModel()` resolved — but the probe showed init can
   resolve while `LanguageModel.availability()` is still "unavailable",
   so the panel overstated. Fixed in `src/main.ts`: after init, the
   handler re-checks live availability and only then reports
   "Available ✓" + backend "On-device (Gemini Nano)"; otherwise it
   shows the live state + "Cloud (Gemini)" with an explanatory note.
   Tests still 20/20, build passes.
5. **Probe method fixes (for the next run).**
   - `initializeDeviceModel()` needs a **trusted user gesture**:
     a synthetic `element.click()` fails with `Requires a user gesture
     when availability is "downloading" or "downloadable"`. The probe
     now clicks via CDP `Input.dispatchMouseEvent` (trusted) and init
     reports "Ready ✓" / "Available ✓" in ~3 s.
   - VM egress proxy: the page's fetches initially failed with
     `net::ERR_TUNNEL_CONNECTION_FAILED` (Chrome's env-proxy handling
     of the credentialed proxy URL), then `ERR_NO_SUPPORTED_PROXIES`
     with explicit `--proxy-server=<env URL>`. Fixed with a local
     CONNECT forwarder (`~/workspace/.tmp/proxy-forwarder.mjs`,
     127.0.0.1:8888 → upstream proxy with `Proxy-Authorization`) +
     `--proxy-server=http://127.0.0.1:8888 --ignore-certificate-errors`
     (throwaway test profile only). Network pre-check then reports
     "internet OK". The forwarder only adapts auth for Chrome; same
     egress, same credentials, no bypass.

## Still to verify after the App Check fix

- Re-run `probe-live.mjs`: expect "Build my plan" → cloud badge
  "Answered in cloud · Gemini" with a real 6-month plan; "Ask
  Compass" long question → cloud badge; "Find matches" still
  on-device-limited in this VM (echo stub) — verify the on-device
  badge in real Chrome instead.
- Then record the demo video (`../video/`) and submit on Devpost
  before **1 Dec 2026 05:00 WIB**.

## Re-run 24 Nov 2026 ~12:08 WIB (probe ulang, App Check BELUM diperbaiki)

- Preview server (127.0.0.1:4173) + forwarder (:8888) still running
  from the morning run; no restart needed. No code changed since the
  11:40 run, so `npm test` / build were not re-run (20/20 + build
  pass then).
- Probe re-run with a redacted copy (`probe-live-redacted.mjs`, same
  steps, 23 s): **401 REPRODUCED** — "Build my plan" still fails
  with `[401] Firebase App Check token is invalid`; console warning
  `@firebase/ai: Unable to obtain a valid App Check token ... 403`
  (×2). Status "Configured ✓", 0 console errors, 0 exceptions,
  mobile 390px no overflow. Find matches / Ask still hit the VM
  echo-stub limit ("The input is too large.") — unchanged,
  environment limit, not an app bug.
- Debug token: the SDK prints it in the page console on every
  localhost run (same fixed Chrome profile, so the same token each
  run). This re-run's saved report (`probe-live-report.json`, run
  05:07:44–05:08:07Z) is verified clean — token line redacted,
  0 UUID-like strings in the file. The 11:40 run's report is backed
  up as `probe-live-report-20261124-1140.json` (also clean — the token
  was already redacted there). The token value is deliberately NOT
  written in this report or any file: whoever runs the browser
  registration must read it from a fresh probe run's live console
  output (run `probe-live-redacted.mjs` — the token line is printed
  to live stdout only, never to disk).
- **Browser step still pending:** register the debug token in the
  Firebase console → App Check → Manage debug tokens, then re-run
  the probe and expect the cloud badge "Answered in cloud · Gemini".

## Parent run 24 Nov ~12:11–12:24 WIB (App Check registered, model retired, Nano stub proven)

- **App Check: REGISTERED 12:11–12:12 WIB** (browser task, cloud browser).
  Token "VM probe localhost" added under App Check → Manage debug tokens
  ("Debug token added", appears in list, masked). No enforcement/provider/key
  changed. The 401 is gone — later cloud calls reach the model backend.
- **Model retired: `gemini-2.5-flash` → `gemini-3.8-flash`** (`src/ai.ts:38`,
  single constant). The first post-registration probe returned `[404] This
  model models/gemini-2.5-flash is no longer available to new users. Please
  update your code to use models/gemini-3.8-flash`. Changed per that vendor
  message; `npm test` 20/20 + build pass after the change.
- **Nano "input too large" is a VM TEST ARTIFACT, not an app bug — PROVEN.**
  Targeted probe `probe-nano-direct.mjs` (raw `LanguageModel` API in the
  headless shell): `availability()` = "available", but a tiny prompt is
  answered by an echo stub — "On-device model is not available in Chromium,
  this API is just echoing back the input" — and the app's real 5,678-char
  match prompt (~1,400 tokens, well within Nano's ~6k context) throws
  `QuotaExceededError: The input is too large.` The headless shell has no
  real Nano. On-device verification is IMPOSSIBLE in the VM; it must happen
  in real Chrome on the daily PC (video recording session).
- **Cloud `gemini-3.8-flash`: 503 "Deadline expired before operation could
  complete"** on Build my plan (full probe 12:13, ~180 s wait; 2 log errors,
  0 console errors). Targeted retry `probe-cloud-retry.mjs` (3 attempts,
  150 s each) was INCONCLUSIVE: attempt 1 got no DOM result in 150 s,
  attempt 2 found the Plan button still disabled (call still in flight),
  script exited at 164 s. Direct REST test to
  `firebasevertexai.googleapis.com` with the project API key returns 401
  "Firebase App Check token is invalid" (with and without the debug token
  as `X-Firebase-AppCheck`) — the SDK's token exchange cannot be bypassed
  from curl, so no shortcut diagnosis. A second full probe is running in
  background for one more 503/success data point.
- **Decisive test = real Chrome on the daily PC** (video session): it tests
  Nano for real AND the cloud call over a real network (no VM proxy). If
  cloud works there, the 503 was a VM-side issue; if it 503s there too, it
  is a backend/model issue and the demo needs a fallback story (local
  matcher + template plan already work and are honestly labelled).
- **GitHub: BLOCKED on sudo mode** (separate browser task, device browser).
  Adding scholarship-compass to the Meta Muse AI installation redirected to
  GitHub "Confirm access" — "Verify via email". Only Wahyu can complete it;
  tab left open in his Chrome. After he confirms, continue the task to add
  the repo, then push-files (manifest `~/workspace/.tmp/compass-push-manifest`,
  18 files) + enable Pages + fill hosted URL in SUBMISSION-DRAFT.md.

## Parent run 24 Nov ~12:26–12:31 WIB — CLOUD BADGE VERIFIED (503 was transient)

- Second full probe (5m32s, 0 console errors, 0 exceptions, 1 log error):
  **Build my plan SUCCEEDED — badge "Answered in cloud · Gemini · 134566 ms",
  3 cards** (timeline + checklist + essay outline). The earlier 503 was a
  transient backend deadline expiry. **Cloud is real but SLOW: ~134 s per
  plan call.** The video script and any judge run must tolerate 2+ min waits;
  a repeat 503 remains possible under load — the app's honest fallback
  (template plan, labelled "not AI-generated") covers it.
- askLong still fails "The input is too large." — it routes PREFER_IN_CLOUD,
  so a slow/failing cloud attempt falls back to the headless-shell stub,
  which throws. Not a separate app bug; in real Chrome the fallback is real
  Nano and the cloud call has the same ~2 min budget. findMatches still
  local fallback (stub), statusAfterInit reports Nano "Available ✓" (the
  stub lies — real verification only in real Chrome).
- Remaining before submit: (1) Wahyu completes GitHub sudo email verification
  (tab open in his Chrome) → add repo to installation → push → Pages →
  hosted URL; (2) record the ≤3 min demo video + verify Nano/cloud badges in
  REAL Chrome on the daily PC; (3) upload video to YouTube (public) →
  submit Devpost before 1 Dec 05:00 WIB.
