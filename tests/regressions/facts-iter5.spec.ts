import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TERMS } from "../../ui/src/lib/glossary.js";
import { EventsFileSchema } from "../../src/core/data-loader.js";

/**
 * The facts in the data, iteration 5 (the content consultant's package, B5): the flagged facts
 * fixed in the flashpoint and scenario files, each with its guard as it stands at its
 * situation's month; every era country with its own debt ratio and a source; and the data check
 * of the dated events (data/events). The facts that live in engine code are the month's rules
 * package's, guarded in its own specs.
 */

const root = join(__dirname, "..", "..");
const readJson = (...p: string[]) => JSON.parse(readFileSync(join(root, ...p), "utf-8"));

type Option = {
  id: string;
  label: string;
  description: string;
  you?: string;
  effects?: Record<string, number>;
};
type Decision = {
  title: string;
  ask?: string;
  situation: string;
  affectedCountries: string[];
  defaultOptionId?: string;
  options: Option[];
};
type Scripted = { turn: number; templateId: string; headline: string; text: string; decision?: Decision };
type Flashpoint = { id: string; scripted: Record<string, Scripted[]> };

const flashpoint = (id: string): Flashpoint => readJson("data", "flashpoints", `${id}.json`);
const scripted = (fpId: string, templateId: string): Scripted => {
  for (const items of Object.values(flashpoint(fpId).scripted))
    for (const it of items) if (it.templateId === templateId) return it;
  throw new Error(`no scripted ${templateId} in ${fpId}`);
};
const scriptedText = (it: Scripted) =>
  [it.headline, it.text, it.decision?.title, it.decision?.situation].join("\n");

const COUNTRIES = readdirSync(join(root, "data", "countries"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => f.replace(/\.json$/, ""));

type Scenario = {
  startYear: number;
  startMonth?: number;
  countryOverrides?: Record<string, { debtGdpRatio?: number }>;
  eraStatus?: Record<string, { status: string; until?: string }>;
  startingWars?: Array<{ attackerId: string; defenderId: string }>;
  briefing?: string[];
  situations?: Array<{ id: string; blurb: string; sources: string[] }>;
  debtSources?: Record<string, string>;
};
const scenario = (id: string): Scenario => readJson("data", "scenarios", `${id}.json`);

/** Countries that are states in the era, or become one during play (an eraStatus with `until`). */
const eraStates = (s: Scenario) =>
  COUNTRIES.filter((id) => {
    const st = s.eraStatus?.[id];
    return !st || !!st.until || !/PART_OF|NOT_INDEPENDENT/.test(st.status);
  });

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const DASH = /[\u2013\u2014]/;
const BANNED = Object.values(TERMS).flatMap((t) => t.banned);
const bannedIn = (s: string) => BANNED.filter((re) => re.test(s)).map(String);

/** The ask rules of the words design: one question of 5 to 14 words, at most 90 characters. */
const askProblems = (ask: string | undefined): string[] => {
  if (!ask) return ["missing"];
  const p: string[] = [];
  if (words(ask) < 5 || words(ask) > 14) p.push(`${words(ask)} words`);
  if (ask.length > 90) p.push(`${ask.length} characters`);
  if (!ask.endsWith("?")) p.push("not a question");
  if (DASH.test(ask)) p.push("dash");
  return [...p, ...bannedIn(ask)];
};
/** A result line: past tense, starting You or Your, at most 12 words, no dash. */
const youProblems = (you: string | undefined): string[] => {
  if (!you) return ["missing"];
  const p: string[] = [];
  if (!/^(You|Your)\b/.test(you)) p.push("does not start with You or Your");
  if (words(you) > 12) p.push(`${words(you)} words`);
  if (DASH.test(you)) p.push("dash");
  return [...p, ...bannedIn(you)];
};

describe("fixed facts in the flashpoints, as they stand at each situation's month", () => {
  it("Machado comes home: her stand-in won the 2024 election, not she", () => {
    const it5 = scripted("caracas-after-maduro", "ve_machado");
    expect(it5.text).not.toMatch(/won the opposition primary, and by most independent counts the 2024 election/);
    expect(it5.text).toMatch(/stand-in won the 2024 election/);
    expect(it5.text).toMatch(/barred from the ballot/);
  });

  it("Bab al-Mandab, month 1: the government has left the strait to defend Aden", () => {
    const yem = scripted("bab-al-mandab-burning", "ye_counteroffensive");
    const sau = scripted("bab-al-mandab-burning", "sa_riyadh_airport");
    expect(yem.turn).toBe(0);
    expect(sau.turn).toBe(0);
    for (const it of [yem, sau]) {
      const text = scriptedText(it);
      expect(text).not.toMatch(/within artillery range of Mokha|is moving, slowly|push north from Khokha/);
      expect(text).toMatch(/defend Aden/);
    }
    // The Riyadh strike was on 10 October: a month before the game opens, not three weeks
    expect(sau.text).toMatch(/^A month after a Houthi missile killed 13/);
  });

  it("the 2026 briefing and the Red Sea situation name the November pullback toward Aden", () => {
    const s = scenario("2026");
    const red = (s.briefing ?? []).find((l) => l.startsWith("Red Sea:"));
    expect(red).toMatch(/in mid-November government forces pulled back from the strait to defend Aden/);
    const sit = (s.situations ?? []).find((x) => x.id === "redsea");
    expect(sit?.blurb).toMatch(/left the strait to defend Aden/);
    expect(sit?.blurb.length).toBeLessThanOrEqual(160); // the situation card cap
    expect(sit?.sources.some((u) => /2026\/11\/15\/yemeni-government-forces-redeploy/.test(u))).toBe(true);
  });

  it("the bazaar strike names no stale rial figure (it passed a million in 2025)", () => {
    const it5 = scripted("hormuz-convoy", "ir_rial");
    expect(scriptedText(it5)).not.toMatch(/past a million/i);
    expect(it5.headline).toMatch(/new low against the dollar/);
  });

  it("the Berlin meeting stays in November 2026, where Kushner spoke of an Article 5-like guarantee", () => {
    // Checked, not changed: the coalition of the willing met in Berlin on 19 November 2026
    for (const id of ["ua_article5_like", "us_article5_like"])
      expect(scripted("ceasefire-or-collapse", id).text).toMatch(/Berlin in November/);
  });

  it("answers name Oman, not its capital: no label says 'via Muscat' or 'through Muscat'", () => {
    for (const f of readdirSync(join(root, "data", "flashpoints")).filter((x) => x.endsWith(".json"))) {
      const fp: Flashpoint = readJson("data", "flashpoints", f);
      for (const items of Object.values(fp.scripted))
        for (const it of items)
          for (const o of it.decision?.options ?? []) expect(o.label, `${f} ${it.templateId}`).not.toMatch(/(via|through) Muscat/);
    }
    const labels = (fp: string, t: string) => scripted(fp, t).decision?.options.map((o) => o.label) ?? [];
    expect(labels("bab-al-mandab-burning", "sa_riyadh_airport")).toContain("Back channel through Oman");
  });
});

describe("the scripted answers' result lines (the result card leads with the player's own move)", () => {
  const files = readdirSync(join(root, "data", "flashpoints")).filter((x) => x.endsWith(".json"));
  for (const f of files) {
    it(`${f}: every answer has its You line, at most 12 words, no dash, the glossary kept`, () => {
      const fp: Flashpoint & { scenarioId?: string } = readJson("data", "flashpoints", f);
      const problems: string[] = [];
      for (const items of Object.values(fp.scripted))
        for (const it of items)
          for (const o of it.decision?.options ?? [])
            for (const p of youProblems(o.you)) problems.push(`${it.templateId}:${o.id} ${p}`);
      expect(problems).toEqual([]);
    });
  }
});

describe("the scripted asks (the card opens on one plain question)", () => {
  const files = readdirSync(join(root, "data", "flashpoints")).filter((x) => x.endsWith(".json"));
  const decisions = (f: string) =>
    Object.values((readJson("data", "flashpoints", f) as Flashpoint).scripted)
      .flat()
      .filter((it) => it.decision);
  for (const f of files) {
    it(`${f}: every scripted decision opens on its ask, 5 to 14 words, at most 90 characters`, () => {
      const problems = decisions(f).flatMap((it) => askProblems(it.decision?.ask).map((p) => `${it.templateId} ${p}`));
      expect(problems).toEqual([]);
    });
  }
  it("all 112 scripted decisions of the eight flashpoints carry one", () => {
    expect(files.flatMap(decisions).filter((it) => it.decision?.ask).length).toBe(112);
  });
});

describe("every era country carries its own debt ratio, with a source", () => {
  for (const id of ["1960", "1990"]) {
    it(`${id}: each state of the era sets debtGdpRatio and names its source`, () => {
      const s = scenario(id);
      const missing = eraStates(s).filter((c) => typeof s.countryOverrides?.[c]?.debtGdpRatio !== "number");
      expect(missing, `no own debt ratio in ${id}`).toEqual([]);
      const unsourced = eraStates(s).filter((c) => !(s.debtSources?.[c] ?? "").trim());
      expect(unsourced, `no debt source in ${id}`).toEqual([]);
      for (const c of eraStates(s)) {
        const d = s.countryOverrides?.[c]?.debtGdpRatio as number;
        expect(Number.isInteger(d) && d >= 0 && d < 400, `${id} ${c}: ${d}`).toBe(true);
      }
    });
  }

  it("the anchors read as the era's own figures, not the 2026 profiles", () => {
    const d = (y: string, c: string) => scenario(y).countryOverrides?.[c]?.debtGdpRatio as number;
    // The customer saw 123% for the United States in 1990; its debt was about half that
    expect(d("1990", "USA")).toBeGreaterThanOrEqual(50);
    expect(d("1990", "USA")).toBeLessThanOrEqual(70);
    expect(d("1960", "GBR")).toBeGreaterThan(100); // still paying for the war
    expect(d("1960", "JPN")).toBeLessThan(20); // balanced budgets until 1965
    expect(d("1990", "JPN")).toBeLessThan(100);
    expect(d("1990", "ITA")).toBeGreaterThan(80);
  });
});

describe("dated events: the data check", () => {
  const dir = join(root, "data", "events");
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".json")) : [];

  it("ships the recent history events for the 2025 and 2026 worlds", () => {
    expect(files.sort()).toEqual(expect.arrayContaining(["2025.json", "2026.json"]));
  });

  for (const f of files)
    it(`${f} parses with the dated event schema of the engine`, () => {
      expect(EventsFileSchema.safeParse(readJson("data", "events", f)).success).toBe(true);
    });

  for (const f of files) {
    const file = readJson("data", "events", f) as {
      scenarioId: string;
      events: Array<{
        id: string;
        date: string;
        seats: string[];
        requiresWar?: [string, string];
        templateId: string;
        headline: string;
        text: string;
        decision: Decision;
        sources: string[];
        reality: { text: string; sources: string[] };
      }>;
    };
    const s = scenario(file.scenarioId);
    const states = eraStates(s);

    it(`${f}: belongs to its scenario, with unique ids`, () => {
      expect(f).toBe(`${file.scenarioId}.json`);
      const ids = file.events.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
      const templates = file.events.map((e) => e.templateId);
      expect(new Set(templates).size).toBe(templates.length);
    });

    for (const e of file.events) {
      it(`${f} ${e.id}: dated inside the world's window, after month 1`, () => {
        const [y, m] = e.date.split("-").map(Number);
        const month = (y - s.startYear) * 12 + (m - (s.startMonth ?? 1));
        // Month 1 is the opening crisis and the first move only (design review 4.6)
        expect(month, e.date).toBeGreaterThanOrEqual(1);
        expect(month, e.date).toBeLessThanOrEqual(47);
      });

      it(`${f} ${e.id}: two sources for the card, and a source for what really happened`, () => {
        const urls = [...e.sources, ...e.reality.sources];
        for (const u of urls) expect(u).toMatch(/^https:\/\//);
        expect(new Set(e.sources).size).toBeGreaterThanOrEqual(2);
        expect(e.reality.sources.length).toBeGreaterThanOrEqual(1);
        expect(e.reality.text.length).toBeGreaterThan(40);
      });

      it(`${f} ${e.id}: seats and countries are states in that era, the war is a starting war`, () => {
        for (const c of [...e.seats, ...e.decision.affectedCountries]) expect(states, c).toContain(c);
        for (const k of e.decision.options.flatMap((o) => Object.keys(o.effects ?? {})))
          if (k.startsWith("relations:")) expect(states).toContain(k.slice("relations:".length));
        if (e.requiresWar) {
          const [a, b] = e.requiresWar;
          const war = (s.startingWars ?? []).some(
            (w) => (w.attackerId === a && w.defenderId === b) || (w.attackerId === b && w.defenderId === a),
          );
          expect(war, `${a}-${b}`).toBe(true);
        }
      });

      it(`${f} ${e.id}: the words keep the rules (ask, labels, result lines, no dash)`, () => {
        expect(askProblems(e.decision.ask), e.decision.ask).toEqual([]);
        expect(e.decision.options.length).toBeGreaterThanOrEqual(2);
        for (const o of e.decision.options) {
          expect(words(o.label), o.label).toBeLessThanOrEqual(6);
          expect(bannedIn(o.label), o.label).toEqual([]);
          expect(youProblems(o.you), `${o.id}: ${o.you}`).toEqual([]);
        }
        const all = JSON.stringify(e);
        expect(DASH.test(all)).toBe(false);
      });

      it(`${f} ${e.id}: the default is one of its answers and costs no capital`, () => {
        const def = e.decision.options.find((o) => o.id === e.decision.defaultOptionId);
        expect(def).toBeDefined();
        expect(def?.effects?.pc ?? 0).toBeGreaterThanOrEqual(0);
      });
    }
  }
});
