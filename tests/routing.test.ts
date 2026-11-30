import { describe, expect, it } from "vitest";
import { SCHOLARSHIPS } from "../src/data/scholarships";
import {
  buildAskPrompt,
  buildMatchPrompt,
  buildPlanPrompt,
  datasetSummary,
  localAnswer,
  localMatch,
  parseMatchJson,
  parsePlanJson,
  routeAsk,
  DEFAULT_PROFILE,
  type Profile,
} from "../src/lib/routing";

describe("routeAsk — hybrid routing", () => {
  it("routes short factual questions on-device", () => {
    expect(routeAsk("What is LPDP?")).toBe("on-device");
    expect(routeAsk("Which scholarships cover full tuition?")).toBe("on-device");
    expect(routeAsk("Is Chevening fully funded?")).toBe("on-device");
  });

  it("routes long questions to the cloud", () => {
    expect(
      routeAsk(
        "I am an Indonesian computer science graduate with a 3.2 GPA and I want to know in detail which scholarships I should apply to and why each one fits my background",
      ),
    ).toBe("cloud");
  });

  it("routes comparisons, plans and essays to the cloud", () => {
    expect(routeAsk("Compare Chevening and MEXT for a master's student")).toBe("cloud");
    expect(routeAsk("Build me a plan for applying to DAAD")).toBe("cloud");
    expect(routeAsk("Help me outline my scholarship essay")).toBe("cloud");
    expect(routeAsk("Give me a month-by-month timeline")).toBe("cloud");
  });

  it("treats empty/whitespace questions as on-device (short)", () => {
    expect(routeAsk("   ")).toBe("on-device");
  });
});

describe("prompt builders", () => {
  it("match prompt includes the profile and every scholarship id, and demands JSON only", () => {
    const prompt = buildMatchPrompt(DEFAULT_PROFILE);
    expect(prompt).toContain("Computer Science");
    expect(prompt).toContain("master");
    for (const s of SCHOLARSHIPS) expect(prompt).toContain(s.id);
    expect(prompt).toContain("Return ONLY valid JSON");
    expect(prompt).not.toContain("2027-");
  });

  it("plan prompt names the target scholarship and forbids invented deadlines", () => {
    const prompt = buildPlanPrompt(DEFAULT_PROFILE, SCHOLARSHIPS[0]);
    expect(prompt).toContain(SCHOLARSHIPS[0].name);
    expect(prompt).toContain("Never invent a specific deadline date");
    expect(prompt).toContain("essayOutline");
  });

  it("ask prompt grounds the model in the dataset and forbids invention", () => {
    const prompt = buildAskPrompt("What is LPDP?", DEFAULT_PROFILE);
    expect(prompt).toContain("Answer ONLY from the scholarship facts below");
    expect(prompt).toContain("LPDP");
    expect(prompt).toContain("What is LPDP?");
  });

  it("dataset summary covers all scholarships", () => {
    const summary = datasetSummary();
    for (const s of SCHOLARSHIPS) expect(summary).toContain(s.name);
  });
});

describe("parseMatchJson", () => {
  it("parses a clean model reply", () => {
    const text = JSON.stringify({
      matches: [
        { id: "chevening", reason: "Fully funded one-year master's in the UK." },
        { id: "mext", reason: "Fully funded study in Japan with a stipend." },
        { id: "lpdp", reason: "Fully funded master's for Indonesians." },
      ],
    });
    const parsed = parseMatchJson(text);
    expect(parsed?.matches).toHaveLength(3);
    expect(parsed?.matches[0].id).toBe("chevening");
  });

  it("tolerates markdown fences around the JSON", () => {
    const text =
      "```json\n" +
      JSON.stringify({
        matches: [
          { id: "chevening", reason: "A" },
          { id: "mext", reason: "B" },
          { id: "lpdp", reason: "C" },
        ],
      }) +
      "\n```";
    expect(parseMatchJson(text)?.matches).toHaveLength(3);
  });

  it("drops unknown ids and duplicates, caps at 5", () => {
    const text = JSON.stringify({
      matches: [
        { id: "chevening", reason: "A" },
        { id: "not-a-scholarship", reason: "B" },
        { id: "chevening", reason: "A again" },
        { id: "mext", reason: "C" },
        { id: "lpdp", reason: "D" },
        { id: "gks", reason: "E" },
        { id: "csc", reason: "F" },
      ],
    });
    const parsed = parseMatchJson(text);
    expect(parsed?.matches.map((m) => m.id)).toEqual([
      "chevening",
      "mext",
      "lpdp",
      "gks",
      "csc",
    ]);
  });

  it("returns null for garbage, too few valid matches, or empty text", () => {
    expect(parseMatchJson("not json at all")).toBeNull();
    expect(parseMatchJson("")).toBeNull();
    expect(
      parseMatchJson(JSON.stringify({ matches: [{ id: "chevening", reason: "only one" }] })),
    ).toBeNull();
    expect(parseMatchJson(JSON.stringify({ matches: [] }))).toBeNull();
  });
});

describe("parsePlanJson", () => {
  it("parses a well-formed plan", () => {
    const text = JSON.stringify({
      timeline: [
        { month: "Month 1", action: "Do X" },
        { month: "Month 2", action: "Do Y" },
        { month: "Month 3", action: "Do Z" },
      ],
      checklist: ["Passport", "Transcript", "CV"],
      essayOutline: ["Point 1", "Point 2", "Point 3"],
    });
    const parsed = parsePlanJson(text);
    expect(parsed?.timeline).toHaveLength(3);
    expect(parsed?.checklist).toHaveLength(3);
    expect(parsed?.essayOutline).toHaveLength(3);
  });

  it("returns null when a section is missing or too short", () => {
    expect(
      parsePlanJson(JSON.stringify({ timeline: [], checklist: ["a"], essayOutline: ["a"] })),
    ).toBeNull();
    expect(parsePlanJson("garbage")).toBeNull();
  });
});

describe("localMatch — deterministic fallback", () => {
  const japanMaster: Profile = {
    ...DEFAULT_PROFILE,
    level: "master",
    countries: "Japan",
    budget: "fully-funded",
  };

  it("returns 5 matches, all real ids, no duplicates", () => {
    const result = localMatch(japanMaster);
    expect(result.matches).toHaveLength(5);
    const ids = result.matches.map((m) => m.id);
    expect(new Set(ids).size).toBe(5);
    for (const id of ids) {
      expect(SCHOLARSHIPS.some((s) => s.id === id)).toBe(true);
    }
  });

  it("ranks a destination-matching scholarship first", () => {
    const result = localMatch(japanMaster);
    expect(result.matches[0].id).toBe("mext");
  });

  it("does not confuse the United States with the United Kingdom", () => {
    const uk: Profile = { ...DEFAULT_PROFILE, level: "master", countries: "United Kingdom" };
    const result = localMatch(uk);
    expect(result.matches[0].id).toBe("chevening");
    expect(result.matches.map((m) => m.id)).not.toContain("fulbright");
    const us: Profile = { ...DEFAULT_PROFILE, level: "master", countries: "United States" };
    expect(localMatch(us).matches[0].id).toBe("fulbright");
  });

  it("never returns a bachelor-only award first for a PhD profile", () => {
    const phd: Profile = { ...DEFAULT_PROFILE, level: "phd", countries: "" };
    const result = localMatch(phd);
    for (const m of result.matches) {
      const s = SCHOLARSHIPS.find((x) => x.id === m.id);
      expect(s?.levels).toContain("phd");
    }
  });

  it("is deterministic — same profile, same order", () => {
    expect(localMatch(japanMaster)).toEqual(localMatch(japanMaster));
  });
});

describe("localAnswer — deterministic directory fallback for Ask", () => {
  it("compares two named scholarships from directory facts only", () => {
    const ans = localAnswer(
      "Compare Chevening and MEXT for a master's student in computer science, including eligibility, funding coverage, and application timelines in detail.",
      DEFAULT_PROFILE,
    );
    expect(ans).not.toBeNull();
    expect(ans?.ids).toEqual(["chevening", "mext"]);
    expect(ans?.text).toContain("Chevening Scholarship");
    expect(ans?.text).toContain("Japanese Government (MEXT) Scholarship");
    expect(ans?.text).toContain("Both are fully funded.");
    expect(ans?.text).toContain("requires work experience");
    expect(ans?.text).toContain("not AI-generated");
    expect(ans?.text).not.toMatch(/\b2027-\d\d\b/);
  });

  it("fact-sheets a single named scholarship", () => {
    const ans = localAnswer("What is LPDP?", DEFAULT_PROFILE);
    expect(ans?.ids).toEqual(["lpdp"]);
    expect(ans?.text).toContain("LPDP Scholarship");
    expect(ans?.text).toContain("https://lpdp.kemenkeu.go.id");
  });

  it("suggests profile matches for an unnamed scholarship question", () => {
    const ans = localAnswer(
      "Which fully funded scholarships fit me?",
      { ...DEFAULT_PROFILE, level: "master", countries: "Japan" },
    );
    expect(ans).not.toBeNull();
    expect(ans?.ids[0]).toBe("mext");
    expect(ans?.text).toContain("closest directory matches");
  });

  it("returns null for questions with no scholarship topic", () => {
    expect(localAnswer("What is the capital of Brazil?", DEFAULT_PROFILE)).toBeNull();
    expect(localAnswer("Tell me a joke", DEFAULT_PROFILE)).toBeNull();
  });

  it("is deterministic", () => {
    const q = "Compare Chevening and MEXT for a master's student";
    expect(localAnswer(q, DEFAULT_PROFILE)).toEqual(localAnswer(q, DEFAULT_PROFILE));
  });
});

describe("dataset integrity", () => {
  it("has 12–15 entries with unique ids, official urls and general windows", () => {
    expect(SCHOLARSHIPS.length).toBeGreaterThanOrEqual(12);
    expect(SCHOLARSHIPS.length).toBeLessThanOrEqual(15);
    const ids = SCHOLARSHIPS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SCHOLARSHIPS) {
      expect(s.name.length).toBeGreaterThan(3);
      expect(s.url).toMatch(/^https:\/\//);
      expect(s.levels.length).toBeGreaterThan(0);
      expect(s.window.length).toBeGreaterThan(0);
      // No specific 2027 deadline dates in the dataset.
      expect(s.window).not.toMatch(/\b2027\b/);
      expect(s.coverage.length).toBeGreaterThan(10);
    }
  });
});
