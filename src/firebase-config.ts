/**
 * Firebase configuration — REAL project values (pasted 24 Nov 2026).
 *
 * Project: "Scholarship Compass" (scholarship-compass-e5329), Spark plan.
 * Firebase AI Logic is active with the Gemini Developer API backend.
 *
 * SECURITY: this file must never contain a service-account key, a debug
 * token, or any other secret. The values here are public web-app
 * identifiers (they are meant to be shipped in client code), not secrets.
 */
export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  /** Google Analytics measurement ID (optional; app does not use Analytics). */
  measurementId?: string;
  /** Optional reCAPTCHA v3 site key for production App Check. */
  recaptchaV3SiteKey?: string;
}

export const FIREBASE_CONFIG: FirebaseConfig = {
  apiKey: "AIzaSyAMl5ihzgfWVyWs2KVVOnsTPjaA1KuGpQM",
  authDomain: "scholarship-compass-e5329.firebaseapp.com",
  projectId: "scholarship-compass-e5329",
  storageBucket: "scholarship-compass-e5329.firebasestorage.app",
  messagingSenderId: "681601085894",
  appId: "1:681601085894:web:ef8628b10bfa3295b5c2c7",
  measurementId: "G-QFTX037SWX",
  recaptchaV3SiteKey: "",
};

/** True only when a real config has been pasted in. */
export function isFirebaseConfigured(config: FirebaseConfig): boolean {
  return (
    config.apiKey !== "" &&
    !config.apiKey.startsWith("YOUR_") &&
    config.projectId !== "" &&
    !config.projectId.startsWith("YOUR_") &&
    config.appId !== "" &&
    !config.appId.startsWith("YOUR_")
  );
}
