/**
 * Pure logic for Scholarship Compass: profile type, Ask routing,
 * prompt builders, match-JSON parsing and the deterministic local
 * matcher. No Firebase imports here — this module is unit-tested
 * with vitest and must stay runnable without any config.
 */
import { SCHOLARSHIPS, type Scholarship } from "../data/scholarships";

export interface Profile {
  level: "bachelor" | "master" | "phd";
  field: string;
  gpaBand: string;
  englishTest: "ielts" | "toefl" | "toefl-itp" | "none";
  englishScore: string;
  budget: "fully-funded" | "partial-ok" | "self-funded";
  countries: string;
}

export const DEFAULT_PROFILE: Profile = {
  level: "master",
  field: "Computer Science",
  gpaBand: "3.0-3.49",
  englishTest: "ielts",
  englishScore: "7.0",
  budget: "fully-funded",
  countries: "United Kingdom, Japan, South Korea",
};

export type InferenceRoute = "on-device" | "cloud";

/**
 * Route an Ask question.
 * Short, factual questions go on-device (fast, private); long or
 * complex ones (comparisons, plans, essays, timelines) go to cloud.
 */
export function routeAsk(question: string): InferenceRoute {
  const q = question.trim().toLowerCase();
  const complex =
    /\b(compare|comparison|versus|vs\.?|plan|timeline|essay|outline|strategy|step[- ]by[- ]step|in[- ]depth|detailed|pros and cons)\b/.test(
      q,
    );
  if (complex) return "cloud";
  if (q.length > 140) return "cloud";
  return "on-device";
}

export interface MatchItem {
  id: string;
  reason: string;
}

export interface MatchResult {
  matches: MatchItem[];
}

/** Compact dataset summary injected into the match prompt. */
export function datasetSummary(): string {
  return SCHOLARSHIPS.map(
    (s) =>
      `- ${s.id}: ${s.name} (${s.country}; levels: ${s.levels.join("/")}; ${s.funding}; ${s.coverage} Window: ${s.window}. ${s.blurb}`,
  ).join("\n");
}

export function buildMatchPrompt(profile: Profile): string {
  return [
    "You are a scholarship advisor. Rank the best scholarships for this Indonesian student.",
    "",
    `Profile: degree level ${profile.level}; field "${profile.field}"; GPA band ${profile.gpaBand} (4.00 scale); English test ${profile.englishTest} score ${profile.englishScore || "not taken"}; budget preference ${profile.budget}; dream destinations: ${profile.countries || "any"}.`,
    "",
    "Candidate scholarships (use ONLY these; do not invent others):",
    datasetSummary(),
    "",
    "Return ONLY valid JSON, no markdown, no extra text:",
    '{"matches":[{"id":"<scholarship id>","reason":"<one sentence, max 25 words>"}, ...]}',
    "Return exactly 5 matches, ordered best first. Prefer fully-funded awards matching the level and destinations; note GPA or work-experience limits in the reason when relevant.",
  ].join("\n");
}

export function buildPlanPrompt(profile: Profile, s: Scholarship): string {
  return [
    "You are a scholarship application coach. Build a deep application plan for this Indonesian student.",
    "",
    `Student: degree level ${profile.level}; field "${profile.field}"; GPA band ${profile.gpaBand}; English test ${profile.englishTest} score ${profile.englishScore || "not taken"}; dream destinations: ${profile.countries || "any"}.`,
    `Target scholarship: ${s.name} (${s.country}; levels: ${s.levels.join("/")}; ${s.funding}; ${s.coverage} Typical window: ${s.window}). Official site: ${s.url}`,
    "",
    "Return ONLY valid JSON, no markdown, no extra text:",
    '{"timeline":[{"month":"Month 1","action":"..."}, ... 6 items, month-by-month counting back from the typical application window],"checklist":["...", ... 8 items],"essayOutline":["point 1","point 2","point 3"]}',
    "Rules: timeline must be 6 month-by-month steps ending with submission; checklist must be concrete documents/tasks for THIS scholarship; essay outline must be exactly 3 points tied to the student's field and the scholarship's values. Never invent a specific deadline date — refer to the typical window only.",
  ].join("\n");
}

export function buildAskPrompt(question: string, profile: Profile): string {
  return [
    "You are Scholarship Compass, a helpful scholarship advisor for Indonesian students.",
    "Answer ONLY from the scholarship facts below. If the question cannot be answered from them, say so briefly and suggest checking the official site. Do not invent deadlines, amounts, or eligibility rules.",
    "",
    datasetSummary(),
    "",
    `Student context (may be relevant): level ${profile.level}, field "${profile.field}", GPA ${profile.gpaBand}, English ${profile.englishTest} ${profile.englishScore || ""}.`,
    "",
    `Question: ${question}`,
    "Keep the answer short (max 120 words) unless the question asks for a comparison or plan.",
  ].join("\n");
}

/**
 * Parse the model's match JSON. Returns null when the text is not
 * usable (bad JSON, unknown ids, wrong count) so the caller can fall
 * back to the deterministic local matcher.
 */
export function parseMatchJson(text: string): MatchResult | null {
  try {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return null;
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    if (typeof parsed !== "object" || parsed === null) return null;
    const matches = (parsed as { matches?: unknown }).matches;
    if (!Array.isArray(matches) || matches.length === 0) return null;
    const cleaned: MatchItem[] = [];
    const seen = new Set<string>();
    for (const m of matches) {
      if (typeof m !== "object" || m === null) continue;
      const { id, reason } = m as { id?: unknown; reason?: unknown };
      if (typeof id !== "string" || typeof reason !== "string") continue;
      if (!SCHOLARSHIPS.some((s) => s.id === id) || seen.has(id)) continue;
      seen.add(id);
      cleaned.push({ id, reason: reason.trim().slice(0, 200) });
    }
    if (cleaned.length < 3) return null;
    return { matches: cleaned.slice(0, 5) };
  } catch {
    return null;
  }
}

export interface PlanResult {
  timeline: { month: string; action: string }[];
  checklist: string[];
  essayOutline: string[];
}

export function parsePlanJson(text: string): PlanResult | null {
  try {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) return null;
    const p = JSON.parse(text.slice(start, end + 1)) as {
      timeline?: unknown;
      checklist?: unknown;
      essayOutline?: unknown;
    };
    if (
      !Array.isArray(p.timeline) ||
      !Array.isArray(p.checklist) ||
      !Array.isArray(p.essayOutline)
    ) {
      return null;
    }
    const timeline = p.timeline
      .filter(
        (t): t is { month: string; action: string } =>
          typeof t === "object" &&
          t !== null &&
          typeof (t as { month?: unknown }).month === "string" &&
          typeof (t as { action?: unknown }).action === "string",
      )
      .slice(0, 8);
    const checklist = p.checklist
      .filter((c): c is string => typeof c === "string")
      .slice(0, 12);
    const essayOutline = p.essayOutline
      .filter((e): e is string => typeof e === "string")
      .slice(0, 5);
    if (timeline.length < 3 || checklist.length < 3 || essayOutline.length < 2) {
      return null;
    }
    return { timeline, checklist, essayOutline };
  } catch {
    return null;
  }
}

/**
 * Deterministic local matcher — used ONLY when no AI model is
 * reachable (no Firebase config and/or no on-device model). It is
 * labelled "Local match" in the UI, never presented as AI output.
 * Scoring: level fit (+3), destination fit (+2 per country hit),
 * fully-funded preference (+2 when requested), GPA band penalty
 * when a stated minimum is above the band.
 */
export function localMatch(profile: Profile, topN = 5): MatchResult {
  const wanted = profile.countries
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  const gpaFloor: Record<string, number> = {
    "3.5+": 3.5,
    "3.0-3.49": 3.0,
    "2.75-2.99": 2.75,
    "below-2.75": 0,
  };
  const floor = gpaFloor[profile.gpaBand] ?? 3.0;

  const scored = SCHOLARSHIPS.map((s) => {
    let score = 0;
    if (s.levels.includes(profile.level)) score += 3;
    else score -= 3;
    for (const w of wanted) {
      // Full-string match only: matching on the first word ("United")
      // would wrongly pair the United States with the United Kingdom.
      const country = s.country.toLowerCase();
      if (country.includes(w) || w.includes(country)) {
        score += 2;
      }
    }
    if (profile.budget === "fully-funded" && s.funding === "Fully funded") score += 2;
    if (s.minGpa) {
      // Only 4.00-scale minima count ("80% / top 20%" is not a GPA).
      const min = parseFloat(s.minGpa);
      if (!Number.isNaN(min) && min <= 4.2 && min > floor + 0.01) score -= 2;
    }
    if (s.workExperience) score -= 0.5;
    return { s, score };
  });
  scored.sort((a, b) => b.score - a.score || a.s.id.localeCompare(b.s.id));
  return {
    matches: scored.slice(0, topN).map(({ s }) => ({
      id: s.id,
      reason: `${s.funding} ${s.levels.join("/")} award in ${s.country}; typical window ${s.window}.`,
    })),
  };
}

export interface LocalAnswer {
  text: string;
  ids: string[];
}

const GENERIC_NAME_WORDS = new Set([
  "scholarship",
  "scholarships",
  "government",
  "award",
  "awards",
  "program",
  "programme",
  "international",
  "national",
  "global",
  "ministry",
  "education",
]);

/** Scholarships named in the question, by id or by a distinctive name word. */
function mentionedScholarships(question: string): Scholarship[] {
  const q = ` ${question.toLowerCase()} `;
  return SCHOLARSHIPS.filter((s) => {
    if (q.includes(s.id)) return true;
    const words = s.name
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !GENERIC_NAME_WORDS.has(w));
    return words.some((w) => q.includes(w));
  });
}

function factSheet(s: Scholarship): string {
  const lines = [
    `${s.name} — ${s.country}`,
    `Levels: ${s.levels.join(", ")} · ${s.funding}`,
    `Covers: ${s.coverage}`,
    `Typical window: ${s.window}.`,
  ];
  if (s.minGpa) lines.push(`Minimum GPA: ${s.minGpa} (4.00 scale).`);
  if (s.workExperience) lines.push(`Requires professional work experience.`);
  lines.push(`Official site: ${s.url}`);
  if (s.blurb) lines.push(s.blurb);
  return lines.join("\n");
}

/** Differences between two scholarships, computed from directory fields only. */
function compareLines(a: Scholarship, b: Scholarship): string[] {
  const out: string[] = [];
  if (a.funding === b.funding) {
    out.push(`Both are ${a.funding.toLowerCase()}.`);
  } else {
    out.push(`${a.name} is ${a.funding.toLowerCase()}; ${b.name} is ${b.funding.toLowerCase()}.`);
  }
  const la = a.levels.join(", ");
  const lb = b.levels.join(", ");
  if (la !== lb) {
    out.push(
      `${a.name} covers ${la}${a.levels.length === 1 ? " only" : ""}; ` +
        `${b.name} covers ${lb}${b.levels.length === 1 ? " only" : ""}.`,
    );
  } else {
    out.push(`Both cover ${la}.`);
  }
  if (a.workExperience && !b.workExperience) {
    out.push(`${a.name} requires work experience; ${b.name} does not list it as a requirement.`);
  } else if (b.workExperience && !a.workExperience) {
    out.push(`${b.name} requires work experience; ${a.name} does not list it as a requirement.`);
  }
  if (a.window !== b.window) {
    out.push(`Typical windows differ: ${a.name} ${a.window}; ${b.name} ${b.window}.`);
  }
  if (a.country !== b.country) {
    out.push(`${a.name} is for ${a.country}; ${b.name} is for ${b.country}.`);
  }
  return out;
}

const TOPIC_WORDS =
  /\b(scholarship|scholarships|study|master|masters|phd|bachelor|abroad|funding|tuition|university|universities|college|degree|apply|application|deadline|gpa|ielts|toefl|stipend)\b/i;

/**
 * Deterministic directory answer for Ask, used ONLY when the cloud
 * model fails (overload / deadline / offline). It is labelled as a
 * directory fact sheet in the UI, never presented as AI output.
 * Returns null for questions with no scholarship topic at all, so the
 * UI can still show the real error instead of an unrelated fact sheet.
 */
export function localAnswer(question: string, profile: Profile): LocalAnswer | null {
  const header =
    "Cloud Gemini is busy right now, so here is an answer from the Scholarship Compass directory (not AI-generated). " +
    "Verify exact deadlines and eligibility on the official sites — windows below are typical annual windows, not this cycle's dates.";
  const mentioned = mentionedScholarships(question);
  if (mentioned.length >= 2) {
    const [a, b] = mentioned.slice(0, 2);
    const parts = [
      header,
      "",
      factSheet(a),
      "",
      factSheet(b),
      "",
      "Key differences:",
      ...compareLines(a, b).map((l) => `- ${l}`),
    ];
    return { text: parts.join("\n"), ids: [a.id, b.id] };
  }
  if (mentioned.length === 1) {
    const [s] = mentioned;
    return {
      text: [header, "", factSheet(s), "", "See the scholarship directory below for similar awards."].join("\n"),
      ids: [s.id],
    };
  }
  if (!TOPIC_WORDS.test(question)) return null;
  const top = localMatch(profile, 3)
    .matches.map((m) => SCHOLARSHIPS.find((s) => s.id === m.id))
    .filter((s): s is Scholarship => s !== undefined);
  const parts = [
    header,
    "",
    "Your question did not name a scholarship in the directory. Based on your saved profile, the closest directory matches are:",
    "",
  ];
  for (const s of top) parts.push(factSheet(s), "");
  return { text: parts.join("\n").trimEnd(), ids: top.map((s) => s.id) };
}
