/**
 * Firebase AI Logic layer — the ONLY place in the app that talks to AI.
 *
 * All inference goes through the Firebase AI Logic SDK:
 *   getAI(app, { backend: new GoogleAIBackend() })
 *   getGenerativeModel(ai, { mode: InferenceMode.* })
 * No direct Gemini REST calls, no API keys in code.
 *
 * Cloud backend: Gemini Developer API (free, no billing) — chosen in the
 * Firebase console during AI Logic setup. Vertex AI is NOT used.
 *
 * When no real Firebase config is present (see firebase-config.ts) every
 * function here reports `configured: false` and the UI falls back to the
 * transparent local matcher — the app never pretends AI answered.
 */
import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  initializeAppCheck,
  ReCaptchaV3Provider,
} from "firebase/app-check";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  type GenerativeModel,
} from "firebase/ai";
import { FIREBASE_CONFIG, isFirebaseConfigured } from "./firebase-config";

export type InferenceSourceLabel = "on-device" | "in-cloud" | "unknown";

export interface GenerateResult {
  text: string;
  source: InferenceSourceLabel;
  ms: number;
}

export const CLOUD_MODEL = "gemini-3.8-flash"; // 24 Nov 2026: gemini-2.5-flash retired for new users (Firebase 404) — vendor error directs to gemini-3.8-flash

let app: FirebaseApp | null = null;
let ai: ReturnType<typeof getAI> | null = null;
let onDeviceModel: GenerativeModel | null = null;
let cloudModel: GenerativeModel | null = null;
let appCheckTried = false;

export function isConfigured(): boolean {
  return isFirebaseConfigured(FIREBASE_CONFIG);
}

/** Lazily create the Firebase app + AI Logic client (null without config). */
export function getFirebaseAI(): ReturnType<typeof getAI> | null {
  if (!isConfigured()) return null;
  if (!ai) {
    app = initializeApp(FIREBASE_CONFIG);
    initAppCheck(app);
    ai = getAI(app, { backend: new GoogleAIBackend() });
  }
  return ai;
}

/**
 * App Check, per the brief:
 * - localhost: enable the debug provider via the
 *   `FIREBASE_APPCHECK_DEBUG_TOKEN` global (auto-generated token when set
 *   to `true`; register the printed token in the console). The token is
 *   NEVER committed — it lives only in the browser session.
 * - production: reCAPTCHA v3 when a site key is configured.
 * - production without a site key: App Check is skipped and the console
 *   must leave App Check unenforced for AI Logic (see README).
 * A failure here never breaks the app — it is logged and inference
 * proceeds without an App Check token.
 */
function initAppCheck(firebaseApp: FirebaseApp): void {
  if (appCheckTried) return;
  appCheckTried = true;
  try {
    const isLocalhost =
      location.hostname === "localhost" || location.hostname === "127.0.0.1";
    const siteKey = FIREBASE_CONFIG.recaptchaV3SiteKey?.trim();
    if (isLocalhost) {
      const g = globalThis as unknown as Record<string, unknown>;
      if (g.FIREBASE_APPCHECK_DEBUG_TOKEN === undefined) {
        // `true` makes the SDK print an auto-generated debug token to the
        // console; register it under App Check > Manage debug tokens.
        g.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      }
    }
    if (siteKey) {
      initializeAppCheck(firebaseApp, {
        provider: new ReCaptchaV3Provider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    } else if (isLocalhost) {
      // Debug provider active via the global above; a provider object is
      // still required by the SDK, so reCAPTCHA v3 is named but the debug
      // token takes precedence on localhost.
      initializeAppCheck(firebaseApp, {
        provider: new ReCaptchaV3Provider("debug"),
        isTokenAutoRefreshEnabled: true,
      });
    } else {
      console.warn(
        "[Scholarship Compass] No reCAPTCHA v3 site key configured; App Check skipped. " +
          "Leave App Check unenforced for AI Logic in the Firebase console, or add a site key.",
      );
    }
  } catch (err) {
    console.warn("[Scholarship Compass] App Check init failed:", err);
  }
}

export function getOnDeviceModel(): GenerativeModel | null {
  const client = getFirebaseAI();
  if (!client) return null;
  if (!onDeviceModel) {
    onDeviceModel = getGenerativeModel(client, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      inCloudParams: { model: CLOUD_MODEL },
    });
  }
  return onDeviceModel;
}

export function getCloudModel(): GenerativeModel | null {
  const client = getFirebaseAI();
  if (!client) return null;
  if (!cloudModel) {
    cloudModel = getGenerativeModel(client, {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: { model: CLOUD_MODEL },
    });
  }
  return cloudModel;
}

export function getCloudPreferModel(): GenerativeModel | null {
  const client = getFirebaseAI();
  if (!client) return null;
  return getGenerativeModel(client, {
    mode: InferenceMode.PREFER_IN_CLOUD,
    inCloudParams: { model: CLOUD_MODEL },
  });
}

/**
 * MUST be called from a user-gesture handler (button click).
 * Downloads the on-device model if needed; `onProgress` receives 0–100.
 */
export async function initializeOnDeviceModel(
  onProgress?: (percent: number) => void,
): Promise<void> {
  const model = getOnDeviceModel();
  if (!model) {
    throw new Error(
      "Firebase is not configured yet — add your firebaseConfig to src/firebase-config.ts first.",
    );
  }
  await model.initializeDeviceModel((p: number) => {
    onProgress?.(Math.round(p * 100));
  });
}

function mapSource(
  raw: string | undefined,
  fallback: InferenceSourceLabel,
): InferenceSourceLabel {
  if (raw === "on_device") return "on-device";
  if (raw === "in_cloud") return "in-cloud";
  return fallback;
}

async function run(
  model: GenerativeModel,
  prompt: string,
  fallback: InferenceSourceLabel,
): Promise<GenerateResult> {
  const t0 = performance.now();
  const response = await model.generateContent(prompt);
  const ms = Math.round(performance.now() - t0);
  return {
    text: response.response.text(),
    source: mapSource(response.response.inferenceSource, fallback),
    ms,
  };
}

/** Match: prefer on-device (Gemini Nano), fall back to cloud. */
export async function generateMatch(prompt: string): Promise<GenerateResult> {
  const model = getOnDeviceModel();
  if (!model) throw new Error("Firebase is not configured.");
  return run(model, prompt, "on-device");
}

/** Deep plan: cloud only. */
export async function generatePlan(prompt: string): Promise<GenerateResult> {
  const model = getCloudModel();
  if (!model) throw new Error("Firebase is not configured.");
  return run(model, prompt, "in-cloud");
}

/** Ask: short/factual → prefer on-device; complex → prefer cloud. */
export async function generateAnswer(
  prompt: string,
  route: "on-device" | "cloud",
): Promise<GenerateResult> {
  const model =
    route === "cloud" ? getCloudPreferModel() : getOnDeviceModel();
  if (!model) throw new Error("Firebase is not configured.");
  return run(model, prompt, route === "cloud" ? "in-cloud" : "on-device");
}

export type OnDeviceAvailability =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable"
  | "unsupported"
  | "unknown";

/**
 * Availability of the browser's built-in Prompt API (Gemini Nano).
 * This is the Chrome `LanguageModel.availability()` signal, not the
 * Firebase SDK's internal state — reported honestly in the UI.
 */
export async function checkOnDeviceAvailability(): Promise<OnDeviceAvailability> {
  try {
    const lm = (globalThis as unknown as {
      LanguageModel?: { availability?: () => Promise<string> };
    }).LanguageModel;
    if (!lm?.availability) return "unsupported";
    const result = await lm.availability();
    if (
      result === "available" ||
      result === "downloadable" ||
      result === "downloading" ||
      result === "unavailable"
    ) {
      return result;
    }
    return "unknown";
  } catch {
    return "unknown";
  }
}
