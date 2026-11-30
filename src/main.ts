import "./style.css";
import {
  SCHOLARSHIPS,
  SCHOLARSHIP_BY_ID,
  type Scholarship,
} from "./data/scholarships";
import {
  DEFAULT_PROFILE,
  buildAskPrompt,
  buildMatchPrompt,
  buildPlanPrompt,
  localAnswer,
  localMatch,
  parseMatchJson,
  parsePlanJson,
  routeAsk,
  type MatchResult,
  type Profile,
} from "./lib/routing";
import {
  checkOnDeviceAvailability,
  generateAnswer,
  generateMatch,
  generatePlan,
  initializeOnDeviceModel,
  isConfigured,
  type GenerateResult,
} from "./ai";

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el as T;
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function badge(source: "on-device" | "in-cloud" | "local" | "unknown", ms?: number): HTMLSpanElement {
  const b = el("span", "", "badge");
  if (source === "on-device") {
    b.classList.add("badge-on-device");
    b.textContent = "Answered on-device · Gemini Nano";
  } else if (source === "in-cloud") {
    b.classList.add("badge-cloud");
    b.textContent = "Answered in cloud · Gemini";
  } else if (source === "local") {
    b.classList.add("badge-local");
    b.textContent = "Local match · no AI model available";
  } else {
    b.classList.add("badge-local");
    b.textContent = "Answered · source not reported by SDK";
  }
  if (ms !== undefined) b.textContent += ` · ${ms} ms`;
  return b;
}

function errorCard(container: HTMLElement, message: string): void {
  container.replaceChildren();
  container.appendChild(el("p", message, "error"));
}

// ---------- Profile (localStorage only) ----------
const PROFILE_KEY = "scholarship-compass-profile";

function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return { ...DEFAULT_PROFILE, ...(JSON.parse(raw) as Partial<Profile>) };
  } catch {
    /* corrupted storage — fall through to defaults */
  }
  return { ...DEFAULT_PROFILE };
}

function readProfileFromForm(): Profile {
  return {
    level: ($("pf-level") as HTMLSelectElement).value as Profile["level"],
    field: ($("pf-field") as HTMLInputElement).value.trim() || "Undecided",
    gpaBand: ($("pf-gpa") as HTMLSelectElement).value,
    englishTest: ($("pf-test") as HTMLSelectElement).value as Profile["englishTest"],
    englishScore: ($("pf-score") as HTMLInputElement).value.trim(),
    budget: ($("pf-budget") as HTMLSelectElement).value as Profile["budget"],
    countries: ($("pf-countries") as HTMLInputElement).value.trim(),
  };
}

function fillForm(p: Profile): void {
  ($("pf-level") as HTMLSelectElement).value = p.level;
  ($("pf-field") as HTMLInputElement).value = p.field;
  ($("pf-gpa") as HTMLSelectElement).value = p.gpaBand;
  ($("pf-test") as HTMLSelectElement).value = p.englishTest;
  ($("pf-score") as HTMLInputElement).value = p.englishScore;
  ($("pf-budget") as HTMLSelectElement).value = p.budget;
  ($("pf-countries") as HTMLInputElement).value = p.countries;
}

let profile = loadProfile();
fillForm(profile);

// ---------- Status panel ----------
async function refreshStatus(): Promise<void> {
  $("status-firebase").textContent = isConfigured()
    ? "Configured ✓"
    : "Not configured — demo mode";
  const avail = await checkOnDeviceAvailability();
  $("status-ondevice").textContent =
    avail === "available"
      ? "Available ✓"
      : avail === "downloadable"
        ? "Downloadable (not yet downloaded)"
        : avail === "downloading"
          ? "Downloading…"
          : avail === "unavailable"
            ? "Unavailable on this device"
            : avail === "unsupported"
              ? "Not supported in this browser"
              : "Unknown";
  $("status-note").textContent = isConfigured()
    ? ""
    : "Demo mode: Firebase config is still a placeholder (see README.md). Matching uses a transparent local ranking until a real config is added; the cloud plan needs a config.";
  if (avail === "unsupported" || avail === "unavailable") {
    $("status-backend").textContent = isConfigured()
      ? "Cloud (Gemini)"
      : "Local ranking only";
  }
}

$("btn-init-model").addEventListener("click", async () => {
  const btn = $("btn-init-model") as HTMLButtonElement;
  const dl = $("status-download");
  btn.disabled = true;
  try {
    dl.textContent = "Starting download…";
    await initializeOnDeviceModel((pct) => {
      dl.textContent = `Downloading on-device model… ${pct}%`;
    });
    dl.textContent = "Ready ✓";
    // Re-check live availability instead of assuming success:
    // initializeDeviceModel() can resolve while the model is still
    // unavailable on this device (seen in VM Chrome: init "Ready" but
    // LanguageModel.availability() stayed "unavailable", and matching
    // fell back to the cloud). The panel must report the truth.
    const avail = await checkOnDeviceAvailability();
    if (avail === "available") {
      $("status-ondevice").textContent = "Available ✓";
      $("status-backend").textContent = "On-device (Gemini Nano)";
    } else {
      await refreshStatus();
      $("status-backend").textContent = "Cloud (Gemini)";
      $("status-note").textContent =
        "The on-device model initialized but is still unavailable in this browser — matching will fall back to the cloud. Use Chrome desktop with the model downloaded for on-device answers.";
    }
  } catch (err) {
    dl.textContent = "Failed — see message below";
    $("status-note").textContent =
      err instanceof Error ? err.message : String(err);
  } finally {
    btn.disabled = false;
  }
});

// ---------- Directory ----------
function scholarshipCard(s: Scholarship): HTMLElement {
  const card = el("article", undefined, "result-card");
  const h = el("h3", s.name);
  card.appendChild(h);
  card.appendChild(
    el(
      "p",
      `${s.country} · ${s.levels.join(" / ")} · ${s.funding}`,
      "meta",
    ),
  );
  card.appendChild(el("p", s.coverage));
  card.appendChild(
    el("p", `Typical window: ${s.window}. Verify dates on the official site.`, "meta"),
  );
  const a = el("a", "Official site ↗");
  a.href = s.url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  card.appendChild(a);
  return card;
}

function renderDirectory(): void {
  const filter = ($("dir-filter") as HTMLSelectElement).value;
  const box = $("directory");
  box.replaceChildren();
  for (const s of SCHOLARSHIPS) {
    if (filter !== "all" && !s.levels.includes(filter as Scholarship["levels"][number])) {
      continue;
    }
    box.appendChild(scholarshipCard(s));
  }
}
$("dir-filter").addEventListener("change", renderDirectory);
renderDirectory();

// ---------- Profile form ----------
$("profile-form").addEventListener("submit", (e) => {
  e.preventDefault();
  profile = readProfileFromForm();
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    $("profile-saved").textContent = "Saved ✓";
  } catch {
    $("profile-saved").textContent = "Could not save (storage blocked)";
  }
});

// ---------- Match ----------
let lastMatches: MatchResult | null = null;

function renderMatches(result: MatchResult, source: "on-device" | "in-cloud" | "local", ms?: number): void {
  const box = $("match-results");
  box.replaceChildren();
  const head = el("div");
  head.appendChild(badge(source, ms));
  box.appendChild(head);
  for (const m of result.matches) {
    const s = SCHOLARSHIP_BY_ID[m.id];
    if (!s) continue;
    const card = scholarshipCard(s);
    const why = el("p", `Why: ${m.reason}`);
    card.insertBefore(why, card.children[1] ?? null);
    const planBtn = el("button", "Build plan for this scholarship");
    planBtn.type = "button";
    planBtn.addEventListener("click", () => {
      const sel = $("plan-select") as HTMLSelectElement;
      sel.value = s.id;
      ($("btn-plan") as HTMLButtonElement).disabled = false;
      $("plan-select").focus();
      document
        .querySelector('[aria-label="Deep plan"]')
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    card.appendChild(planBtn);
    box.appendChild(card);
  }
  const sel = $("plan-select") as HTMLSelectElement;
  sel.replaceChildren();
  for (const m of result.matches) {
    const s = SCHOLARSHIP_BY_ID[m.id];
    if (!s) continue;
    const opt = el("option", `${s.name} — ${s.country}`);
    opt.value = s.id;
    sel.appendChild(opt);
  }
  ($("btn-plan") as HTMLButtonElement).disabled = false;
  lastMatches = result;
}

$("btn-match").addEventListener("click", async () => {
  const btn = $("btn-match") as HTMLButtonElement;
  const meta = $("match-meta");
  btn.disabled = true;
  meta.textContent = "Matching…";
  try {
    if (!isConfigured()) {
      // Honest demo path: no Firebase, no model — deterministic ranking.
      const result = localMatch(profile);
      renderMatches(result, "local");
      meta.textContent =
        "Local ranking — add your firebaseConfig to enable on-device AI matching.";
      $("status-backend").textContent = "Local ranking only";
      return;
    }
    const res: GenerateResult = await generateMatch(buildMatchPrompt(profile));
    const parsed = parseMatchJson(res.text);
    if (parsed) {
      // Unknown SDK source: fall back to the requested mode (on-device).
      renderMatches(parsed, res.source === "unknown" ? "on-device" : res.source, res.ms);
      meta.textContent = `Top ${parsed.matches.length} matches`;
      $("status-backend").textContent =
        res.source === "on-device" ? "On-device (Gemini Nano)" : "Cloud (Gemini)";
    } else {
      const fallback = localMatch(profile);
      renderMatches(fallback, "local");
      meta.textContent =
        "The model returned unusable JSON, so a local ranking is shown instead.";
    }
  } catch (err) {
    const fallback = localMatch(profile);
    renderMatches(fallback, "local");
    meta.textContent =
      `AI matching failed (${err instanceof Error ? err.message : String(err)}). ` +
      "Local ranking shown instead.";
  } finally {
    btn.disabled = false;
  }
});

// ---------- Deep plan ----------
function renderPlan(
  plan: { timeline: { month: string; action: string }[]; checklist: string[]; essayOutline: string[] },
  source: "in-cloud" | "local",
  ms?: number,
  note?: string,
): void {
  const box = $("plan-results");
  box.replaceChildren();
  const head = el("div");
  if (source === "in-cloud") head.appendChild(badge("in-cloud", ms));
  else {
    const b = el("span", "Template · not AI-generated", "badge badge-local");
    head.appendChild(b);
  }
  if (note) head.appendChild(el("p", note, "hint"));
  box.appendChild(head);

  const tlCard = el("article", undefined, "result-card");
  tlCard.appendChild(el("h3", "Application timeline"));
  const tl = el("ol", undefined, "timeline");
  for (const t of plan.timeline) {
    tl.appendChild(el("li", `${t.month}: ${t.action}`));
  }
  tlCard.appendChild(tl);
  box.appendChild(tlCard);

  const clCard = el("article", undefined, "result-card");
  clCard.appendChild(el("h3", "Document checklist"));
  const cl = el("ul", undefined, "checklist");
  for (const c of plan.checklist) cl.appendChild(el("li", c));
  clCard.appendChild(cl);
  box.appendChild(clCard);

  const esCard = el("article", undefined, "result-card");
  esCard.appendChild(el("h3", "Essay outline"));
  const es = el("ol");
  for (const p of plan.essayOutline) es.appendChild(el("li", p));
  esCard.appendChild(es);
  box.appendChild(esCard);
}

const GENERIC_PLAN = {
  timeline: [
    { month: "Month 1", action: "Read the official guidance and confirm you meet the eligibility rules." },
    { month: "Month 2", action: "Sit the English test if you have not already, and request transcripts." },
    { month: "Month 3", action: "Shortlist target programmes and contact referees." },
    { month: "Month 4", action: "Draft the study objective / personal statement and CV." },
    { month: "Month 5", action: "Collect reference letters and finalise all documents." },
    { month: "Month 6", action: "Submit before the typical window closes; keep copies of everything." },
  ],
  checklist: [
    "Valid passport / national ID",
    "Academic transcripts and diplomas (with English translation if needed)",
    "English test score (IELTS / TOEFL)",
    "Curriculum vitae (CV)",
    "Study objective / personal statement",
    "Two reference letters",
    "Proof of any work experience claimed",
    "Completed online application on the official portal",
  ],
  essayOutline: [
    "Why this field, and what problem in Indonesia you want to solve with it",
    "What you have already done — study, work, community — that proves you can do it",
    "How you will use the degree after returning home",
  ],
};

$("btn-plan").addEventListener("click", async () => {
  const btn = $("btn-plan") as HTMLButtonElement;
  const sel = $("plan-select") as HTMLSelectElement;
  const s = SCHOLARSHIP_BY_ID[sel.value];
  if (!s) return;
  btn.disabled = true;
  try {
    if (!isConfigured()) {
      renderPlan(
        GENERIC_PLAN,
        "local",
        undefined,
        "Cloud plan unavailable — Firebase is not configured yet. This generic template is shown so you can see the layout; add your firebaseConfig to get an AI plan tailored to this scholarship.",
      );
      return;
    }
    const res = await generatePlan(buildPlanPrompt(profile, s));
    let parsed = parsePlanJson(res.text);
    if (!parsed) {
      // The cloud answered but the output was unusable — try once more
      // before falling back to the generic template. The first call
      // succeeded, so the model is responsive right now; a retry is
      // cheap and often yields valid JSON. A throw here still lands in
      // the outer catch (generic template + "cloud busy" note).
      const retry = await generatePlan(buildPlanPrompt(profile, s));
      parsed = parsePlanJson(retry.text);
      if (parsed) {
        renderPlan(parsed, "in-cloud", retry.ms);
        return;
      }
    }
    if (parsed) {
      renderPlan(parsed, "in-cloud", res.ms);
    } else {
      renderPlan(
        GENERIC_PLAN,
        "local",
        undefined,
        "The cloud model returned unusable output, so a generic template is shown instead.",
      );
    }
  } catch (err) {
    // Cloud failed (overload / deadline / offline): show the generic
    // template instead of a bare error, labelled as not AI-generated.
    renderPlan(
      GENERIC_PLAN,
      "local",
      undefined,
      "The cloud model is busy right now, so this generic template is shown instead — try again later for an AI plan tailored to this scholarship.",
    );
  } finally {
    btn.disabled = false;
  }
});

// ---------- Ask ----------
$("ask-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("ask-input") as HTMLInputElement;
  const question = input.value.trim();
  if (!question) return;
  const route = routeAsk(question);
  const box = $("ask-results");
  box.replaceChildren();
  const card = el("article", undefined, "result-card");
  card.appendChild(el("h3", `Q: ${question}`));
  const body = el("p", "Thinking…", "answer");
  card.appendChild(body);
  box.appendChild(card);
  try {
    if (!isConfigured()) {
      body.textContent =
        `This question would be routed ${route === "on-device" ? "on-device (Gemini Nano)" : "to the cloud (Gemini)"} once Firebase is configured. ` +
        "For now, browse the scholarship directory below — every entry links to its official site.";
      const b = el("span", "", "badge badge-local");
      b.textContent = `Would route: ${route === "on-device" ? "on-device" : "cloud"} · Firebase not configured`;
      card.insertBefore(b, body);
      return;
    }
    const res = await generateAnswer(buildAskPrompt(question, profile), route);
    body.textContent = res.text.trim() || "(Empty answer — please try again.)";
    const b = badge(res.source, res.ms);
    card.insertBefore(b, body);
    $("status-backend").textContent =
      res.source === "on-device" ? "On-device (Gemini Nano)" : "Cloud (Gemini)";
  } catch (err) {
    // Cloud failed (overload / deadline / offline): answer from the
    // local directory instead of a bare error, honestly labelled.
    const fallback = localAnswer(question, profile);
    if (fallback) {
      body.textContent = fallback.text;
      const b = el(
        "span",
        "Local answer · cloud busy — from the directory, not AI",
        "badge badge-local",
      );
      card.insertBefore(b, body);
      $("status-backend").textContent = "Local directory (cloud busy)";
    } else {
      body.textContent = "";
      const errP = el(
        "p",
        `Could not get an answer: ${err instanceof Error ? err.message : String(err)}`,
        "error",
      );
      card.appendChild(errP);
    }
  }
});

void refreshStatus();
