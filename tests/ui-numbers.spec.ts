import { describe, expect, it, vi } from "vitest";

// The UI store reads window.location at import; a bare stand-in is enough for these pure helpers
vi.hoisted(() => {
  (globalThis as unknown as { window: unknown }).window ??= { location: { search: "" }, innerWidth: 1440 };
});
import { readFileSync } from "node:fs";
import { buildPages } from "../ui/src/lib/debrief.js";
import {
  factTone,
  fmtChange,
  fmtEffect,
  fmtForecast,
  fmtGap,
  fmtLevel,
  fmtPair,
  fmtRate,
  fmtSigned,
  fmtValue,
  isMonthStat,
  levelChange,
  MINUS,
  shareFacts,
  shownDelta,
  shownValue,
  splitMonth,
} from "../ui/src/lib/numbers.js";
import { defaultSide } from "../ui/src/lib/sides.js";
import { goalsLine, missionSummary } from "../ui/src/lib/goals.js";
import { cardData, endScene, kindRank, placeAxisLabels, rankHeadline, rankLines } from "../ui/src/components/reveal/model.js";
import { countText } from "../ui/src/lib/useCountUp.js";
import type { RevealPayload, TurnReport, WorldState } from "../ui/src/store/gameStore.js";

/**
 * F-01-3: every number the month shows comes from one source and is coloured by what it means for
 * the player. Marcus saw approval 74 → 71.1 on a card and 70 on the tile, and a tension jump from a
 * Pakistani test credited to "Court North Korea"; Dan saw "Demand full withdrawal" forecast tension
 * up and then read tension 74 → 73 under it; Sam saw a green bar next to a red chip (UAE 75 → 71).
 */

const world = { playerCountryId: "USA", globalTension: 47, countries: [] } as unknown as WorldState;

function report(over: Partial<TurnReport> = {}): TurnReport {
  return {
    turn: 5,
    orders: [],
    decisions: [],
    deltas: { approval: { before: 74, after: 70.4 } },
    causes: ["Pakistan tested a nuclear device: world tension jumped"],
    moments: [],
    relations: [],
    world: [],
    wars: [],
    tension: { before: 33, after: 47 },
    ...over,
  } as TurnReport;
}

describe("one source for the month's numbers", () => {
  it("colours by good or bad for the player, never by the bare sign", () => {
    // Sam: the UAE's view of you fell 75 to 71 (a rise is good): bad, bar and chip alike
    expect(factTone({ label: "The UAE's view of you", before: 75, after: 71, good: true })).toBe("bad");
    // QA: a drop in world tension is good even when the fact does not say so
    expect(factTone({ label: "World tension", before: 74, after: 70 })).toBe("good");
    expect(factTone({ label: "Global tension", before: 70, after: 74, good: false })).toBe("bad");
    expect(factTone({ label: "Approval", before: 50, after: 50.01 })).toBe("flat");
  });

  it("shows whole numbers, and changes that add up from the shown values", () => {
    expect(fmtValue(71.1)).toBe("71");
    expect(fmtValue(1.234, "%/yr")).toBe("1.2");
    expect(shownDelta(74, 70.4)).toBe(-4);
    expect(shownDelta(74, 71.1, undefined, true)).toBe(-3);
    const s = splitMonth(74, 70.4, -0.4);
    expect(s).toEqual({ total: -4, yours: -4, rest: 0 });
    const t = splitMonth(74, 70.4, -1.4);
    expect(t.yours + t.rest).toBe(t.total);
  });

  it("a card shows a move's share of a month stat, never a second 'after' value", () => {
    const facts = shareFacts([
      { label: "Approval", before: 74, after: 71.1, good: true },
      { label: "Global tension", before: 74, after: 75, good: false },
      { label: "North Korea's view of you", before: -85, after: -75, good: true },
    ]);
    // F-05-93 (iteration 5): a view is a fact the month keeps a total of too, so the move shows its share
    expect(facts.map((f) => !!f.share)).toEqual([true, true, true]);
    expect(shareFacts([{ label: "Mobilization", before: 40, after: 55, unit: "%" }])[0].share).toBeUndefined();
    expect(isMonthStat("World tension")).toBe(true);
  });

  it("the debrief never puts the month's tension under one order (Marcus, Dan)", () => {
    const r = report({
      highlight: { ref: "order", index: 0 },
      orders: [{ type: "DIPLOMACY_IMPROVE_RELATIONS", label: "Court North Korea", target: "PRK", ok: true, detail: "Carried out", facts: [{ label: "North Korea's view of you", before: -99, after: -94, good: true }] }],
      decisions: [{ title: "Secure line: President Zelensky", choice: "Demand a full withdrawal", kind: "CALL", withCountry: "UKR", attended: true, facts: [{ label: "Global tension", before: 74, after: 75, good: false }, { label: "Approval", before: 63, after: 63.5, good: true }] }],
    } as Partial<TurnReport>);
    const pages = buildPages(r, world);
    const cards = pages.flatMap((p) => p.cards);
    for (const c of cards)
      for (const f of c.facts) {
        // no card carries the month's 33 → 47
        if (/tension/i.test(f.label)) expect([f.before, f.after]).not.toEqual([33, 47]);
        if (isMonthStat(f.label)) expect(f.share).toBe(true);
      }
    const call = cards.find((c) => c.country === "UKR");
    const tension = call?.facts.find((f) => /tension/i.test(f.label));
    // the forecast said tension up; the card shows the call's own +1, as a share
    expect(tension && factTone(tension)).toBe("bad");
    expect(tension && shownDelta(tension.before, tension.after, tension.unit, true)).toBe(1);
  });

  it("a country card leads with the month's view and credits your move only with its own part (Dan, Poland)", () => {
    const r = report({
      orders: [{ type: "DIPLOMACY_IMPROVE_RELATIONS", label: "Court Poland", target: "POL", ok: true, detail: "Carried out", facts: [{ label: "Poland's view of you", before: -80, after: -78, good: true }] }],
      relations: [{ id: "POL", before: -80, after: -92 }],
    } as Partial<TurnReport>);
    const card = buildPages(r, world).flatMap((p) => p.cards).find((c) => c.country === "POL");
    expect(card?.facts[0]).toMatchObject({ before: -80, after: -92 });
    expect(card?.facts[0].label).toMatch(/this month$/);
    const mine = card?.facts.find((f) => f.share);
    expect(mine && factTone(mine)).toBe("good");
  });
});

// Iteration 5, the design review 4.1 and 8.3 B4-a: one formatter for every figure the player sees.
// Sam: "decimals next to whole numbers look like raw engine output"; Olivia: "hide the decimals";
// Maya's 49.96 read 50% beside a goal "needs 50%" that was Off track.
describe("the formatter: a level, a change, a forecast, a rate", () => {
  it("a level is a whole number by Math.round, with a real minus sign", () => {
    expect(fmtLevel(54.4, "%")).toBe("54%");
    expect(fmtLevel(49.5, "%")).toBe("50%");
    expect(fmtLevel(49.49, "%")).toBe("49%");
    expect(fmtLevel(-91.2)).toBe(`${MINUS}91`);
    expect(fmtLevel(-0.4)).toBe("0");
    expect(fmtLevel(12000, "troops")).toBe("12,000");
    expect(fmtLevel(1204.4, "$B")).toBe("$1,204B");
    expect(shownValue(49.96)).toBe(50);
    expect(Object.is(shownValue(-0.2), -0)).toBe(false);
  });

  it("a change is the difference of the two shown figures, never of the raw values", () => {
    expect(levelChange(74, 70.4)).toBe(-4);
    expect(levelChange(49.4, 50.6)).toBe(2);
    expect(fmtChange(50.4, 57.4)).toBe("+7");
    expect(fmtChange(74, 70.4)).toBe(`${MINUS}4`);
    expect(fmtChange(50.2, 49.8)).toBe("0");
    expect(fmtPair(-100, -91.2)).toBe(`${MINUS}100 → ${MINUS}91`);
    expect(fmtPair(50.4, 57.4, "%")).toBe("50% → 57%");
    expect(fmtSigned(3)).toBe("+3");
  });

  it("a forecast says about, and a change under one half reads in words, never about 0 or +0", () => {
    expect(fmtForecast(8.2)).toBe("about +8");
    expect(fmtForecast(-2.6)).toBe(`about ${MINUS}3`);
    expect(fmtForecast(0.4)).toBe("a little up");
    expect(fmtForecast(-0.3)).toBe("a little down");
    expect(fmtForecast(0)).toBe("no change");
    for (const d of [0.49, -0.49, 0.1, -0.01]) expect(fmtForecast(d)).not.toMatch(/about [+−-]?0\b|\+0\b/);
    expect(fmtEffect(5.4)).toBe("+5");
    expect(fmtEffect(0.2)).toBe("a little up");
    expect(fmtEffect(-0.2)).toBe("a little down");
    // B2: the war call's "Offer talks" carries approval -0.5, and Math.round(-0.5) is -0
    expect(fmtForecast(-0.5)).toBe("a little down");
    expect(fmtForecast(0.5)).toBe("about +1");
    expect(fmtForecast(-0.49)).toBe("a little down");
    expect(fmtForecast(-0.51)).toBe(`about ${MINUS}1`);
    expect(fmtEffect(-0.5)).toBe("a little down");
    expect(fmtEffect(0)).toBe("no change");
    expect(fmtForecast(-0.05, "%/yr")).toBe("a little down");
  });

  it("one decimal only on a rate and on the verdict's gap", () => {
    expect(fmtRate(1.234)).toBe("+1.2");
    expect(fmtRate(-0.44)).toBe(`${MINUS}0.4`);
    expect(fmtRate(0)).toBe("0.0");
    expect(fmtLevel(3.44, "% of GDP")).toBe("3.4");
    expect(fmtForecast(0.04, "%/yr")).toBe("a little up");
    expect(fmtForecast(0.4, "%/yr")).toBe("about +0.4");
    expect(fmtChange(1.21, 1.64, "%/yr")).toBe("+0.4");
    expect(fmtGap(55.24)).toBe("55.2");
    // Every other figure is whole
    for (const v of [0.3, 12.5, 49.96, -12.5, 99.6]) expect(fmtLevel(v)).not.toContain(".");
  });

  it("no figure carries the hyphen as its minus", () => {
    for (const s of [fmtLevel(-3), fmtChange(5, 1), fmtForecast(-4), fmtEffect(-4), fmtRate(-1), fmtGap(-0.5), fmtPair(-3, -9)])
      expect(s).not.toContain("-");
  });
});

describe("title screen side (Maya)", () => {
  const fp = { id: "ceasefire-or-collapse", playable: [{ countryId: "UKR" }, { countryId: "RUS" }, { countryId: "USA" }] };
  it("a new crisis selects its first side, not the side kept from the last crisis", () => {
    expect(defaultSide(fp, { flashpointId: "hormuz-convoy", countryId: "USA" })).toBe("UKR");
  });
  it("today's crisis selects today's side", () => {
    expect(defaultSide(fp, { flashpointId: "ceasefire-or-collapse", countryId: "RUS" })).toBe("RUS");
    expect(defaultSide(undefined, null)).toBe("");
  });
});

describe("reveal ranking and share card (Ruth, Noah)", () => {
  const payload = JSON.parse(readFileSync("tests/fixtures/reveal/payload-hormuz-usa.json", "utf-8")) as RevealPayload;
  it("one phrasing for the percentile: never 'better than 34%' beside 'top 66%'", () => {
    const r = { ...payload, ranking: { ...payload.ranking, percentile: 64 } };
    const lines = rankLines(r, []);
    expect(lines).toContain("Better than 64% of simulated leaders");
    expect(lines.join(" ")).not.toMatch(/top \d+%/i);
  });
  it("a failed run's card says what it missed", () => {
    const r: RevealPayload = { ...payload, verdict: { ...payload.verdict, victory: false, classification: "So Close", missedLine: "You missed Israel stays on side by 1 (60 of 61)." } };
    const card = cardData(r, [], null);
    expect(card.subtitle).toContain("So Close");
    expect(card.subtitle).toContain("missed Israel stays on side by 1");
  });
});

describe("reveal leads with the outcome, the percentile is kind (F-02-1, Olivia)", () => {
  const payload = JSON.parse(readFileSync("tests/fixtures/reveal/payload-hormuz-usa.json", "utf-8")) as RevealPayload;
  const bench = { smart: { n: 30 }, random: { n: 30 }, none: { n: 30 } } as unknown as RevealPayload["ranking"]["benchmarks"];
  // Olivia's ending: Mission Complete, then "Better than 9% of simulated competent leaders" as the headline
  const won: RevealPayload = {
    ...payload,
    verdict: { ...payload.verdict, victory: true, label: "MISSION COMPLETE" },
    ranking: { ...payload.ranking, percentile: 9, percentileLabel: "better than 9% of simulated competent leaders", benchmarks: bench },
  };
  it("the ranking headline of a win leads with the outcome and achievements, never the percentile", () => {
    const h = rankHeadline(won, []);
    expect(h.startsWith("Mission complete")).toBe(true);
    expect(h).not.toMatch(/\d+%/);
    expect(h).toContain("Your first run: a ladder of 90 runs to climb");
  });
  it("a first run reads as a ladder to climb; a low percentile stays off the share card", () => {
    expect(kindRank(won, [])).toBe("Your first run: a ladder of 90 runs to climb");
    const lines = rankLines(won, []);
    expect(lines[0]).toBe("Your first run: a ladder of 90 runs to climb");
    expect(lines.join(" ")).not.toMatch(/9%/);
    expect(cardData(won, [], null).rankLines[0]).toBe("Your first run: a ladder of 90 runs to climb");
  });
  it("later runs name the place among your own runs", () => {
    const run = (saveId: string, presidencyScore: number) => ({ ...won.run, saveId, presidencyScore });
    expect(kindRank(won, [run("a", 999), run("b", 1)])).toBe("#2 of your 3 runs on this seat");
    expect(kindRank(won, [run("a", 1)])).toBe("Your best of 2 runs on this seat");
  });
});


// QA3R-2a (F-01-3): "Your view of Iran -75 to -68" on the card while the month ended at -89 and
// the mission strip said -75 to -89. Your own view is what relation goals measure: the month
// total leads, the order's own effect follows as its share. QA3R-2e: the Mission sheet said
// "0 of 0 on track" in a Term; the desk and the sheet share one summary.
describe("your own view of a country and the mission summary (QA3R-2a, 2e)", () => {
  it("a country card leads with your view over the month when your order moved it (Marcus, Iran)", () => {
    const r = report({
      orders: [{ type: "DIPLOMACY_IMPROVE_RELATIONS", label: "Court Iran", target: "IRN", ok: true, detail: "Carried out", facts: [{ label: "Your view of Iran", before: -75, after: -68, good: true }] }],
      yourView: [{ id: "IRN", before: -75, after: -89 }],
    } as Partial<TurnReport>);
    const card = buildPages(r, world).flatMap((p) => p.cards).find((c) => c.country === "IRN");
    expect(card?.facts[0]).toMatchObject({ before: -75, after: -89 });
    expect(card?.facts[0].label).toMatch(/^Your view of .* this month$/);
    const own = card?.facts.find((f) => f.share);
    expect(own).toMatchObject({ before: -75, after: -68, share: true });
  });

  it("with both views, both month totals come before the order's shares", () => {
    const r = report({
      orders: [{ type: "DIPLOMACY_IMPROVE_RELATIONS", label: "Court Iran", target: "IRN", ok: true, detail: "Carried out", facts: [{ label: "Your view of Iran", before: -75, after: -68, good: true }, { label: "Iran's view of you", before: -80, after: -76, good: true }] }],
      relations: [{ id: "IRN", before: -80, after: -90 }],
      yourView: [{ id: "IRN", before: -75, after: -89 }],
    } as Partial<TurnReport>);
    const card = buildPages(r, world).flatMap((p) => p.cards).find((c) => c.country === "IRN");
    const firstShare = card!.facts.findIndex((f) => f.share);
    const totals = card!.facts.filter((f) => /this month$/.test(f.label));
    expect(totals.length).toBe(2);
    expect(firstShare === -1 || firstShare >= 2).toBe(true);
  });

  it("the mission summary never says 0 of 0, on the desk and the Mission sheet", () => {
    expect(missionSummary([], 3, 48)).toBe("Month 4 of 48");
    expect(missionSummary([], 3, 48)).not.toMatch(/0 of 0/);
    const bonusOnly = [{ label: "Score 115+", met: false, bonus: true } as never];
    expect(missionSummary(bonusOnly, 0, 48)).toBe("Month 1 of 48");
    // Every mount point uses the shared summary, none builds its own "of N on track" (the goal
    // line became the state band's Mission button in iteration 4, D-80)
    expect(goalsLine([])).toBeNull();
    expect(goalsLine(bonusOnly)).toBeNull();
    for (const f of ["ui/src/components/Drawers.tsx", "ui/src/components/StateBand.tsx"]) {
      const src = readFileSync(f, "utf-8");
      expect(src, f).toContain("missionSummary(");
      expect(src, f).not.toMatch(/\{onTrack\} of \{/);
    }
  });
});

// QA3R-3g: "377 seats, majority won" closed a China flashpoint (TERM_COMPLETED mapped to the
// election scene). QA3R-2i: the Presidency Score painted 0 for 1.3 s before counting.
describe("closing scene and score count (QA3R-3g, 2i)", () => {
  const REASONS = ["TERM_COMPLETED", "OBJECTIVE_FAILED", "LOST_ELECTION", "DEPOSED_COUP", "IMPEACHED", "REVOLUTION"];
  it("a flashpoint end or a one-party regime never closes on the election scene", () => {
    for (const reason of REASONS)
      for (const lost of [false, true]) {
        expect(endScene(reason, { flashpointId: "scarborough-line", regime: "COMMUNIST" }, lost), reason).not.toBe("election");
        expect(endScene(reason, { flashpointId: "ceasefire-or-collapse", regime: "DEMOCRACY" }, lost), reason).not.toBe("election");
        for (const regime of ["COMMUNIST", "AUTOCRACY", "MONARCHY", "THEOCRACY", "MILITARY_JUNTA"])
          expect(endScene(reason, { flashpointId: null, regime }, lost), `${reason} ${regime}`).not.toBe("election");
      }
    // A democracy's Term still ends at the ballot box
    expect(endScene("TERM_COMPLETED", { flashpointId: null, regime: "DEMOCRACY" }, false)).toBe("election");
    // Both mount points ask endScene
    for (const f of ["ui/src/components/reveal/stages.tsx", "ui/src/components/EndScreen.tsx"]) {
      const src = readFileSync(f, "utf-8");
      expect(src, f).toContain("endScene(");
      expect(src, f).not.toMatch(/END_SCENE\[/);
    }
  });

  it("the verdict score is never painted 0 while it waits to count", () => {
    expect(countText(562, 0)).not.toBe("0");
    expect(countText(562, 0.2)).toBe("1");
    expect(countText(562, 300.4)).toBe("300");
    expect(countText(562, 562)).toBe("562");
    expect(countText(0, 0)).toBe("0");
    expect(readFileSync("ui/src/components/reveal/stages.tsx", "utf-8")).toMatch(/countText\(p\.total, useCountUp\(/);
  });
});

// QA3R-6a (phone): the STEP ACHIEVED stamp sat over the big number's label on the result card.
describe("the result card stamp never sits on the big number (QA3R-6a)", () => {
  it("the big figure sits on the sheet, the stamps on the picture, one at its top and one at its foot", () => {
    // iteration 5: the big figure moved from the picture to the sheet (the month-end pair, F-05-93)
    const tsx = readFileSync("ui/src/scenes/ResultCard.tsx", "utf-8");
    const body = tsx.indexOf('className="rc-body"');
    const picture = tsx.slice(tsx.indexOf("rc-visual"), body);
    expect(picture).toContain("rc-done");
    expect(picture).toContain("rc-step");
    expect(picture).not.toContain("rc-big");
    expect(tsx.indexOf("rc-big-num")).toBeGreaterThan(body);
    const css = readFileSync("ui/src/scenes/result.css", "utf-8");
    expect(css).toMatch(/\.rc-step \{[^}]*top:/);
    expect(css).toMatch(/\.rc-done \{[^}]*bottom:/);
  });
});

// QA3R-6a (reveal at 1440): the moments axis alternated labels up and down, so neighbours two
// months apart collided. placeAxisLabels gives each label a free side or none.
describe("moment axis labels never overlap (QA3R-6a)", () => {
  const spanOf = (it: { x: number; width: number; anchor: string }) =>
    it.anchor === "start" ? [it.x, it.x + it.width] : it.anchor === "end" ? [it.x - it.width, it.x] : [it.x - it.width / 2, it.x + it.width / 2];
  it("no two labels on one side overlap, whatever the spacing; big marks always get a side", () => {
    for (const step of [20, 45, 80, 140]) {
      const items = Array.from({ length: 10 }, (_, i) => ({ x: 26 + i * step, width: 120 + (i % 3) * 40, anchor: "middle" as const, big: i === 4 }));
      const sides = placeAxisLabels(items);
      expect(sides[4], `step ${step}`).not.toBeNull();
      for (const side of ["up", "down"])
        for (let i = 0; i < items.length; i++)
          for (let j = i + 1; j < items.length; j++) {
            if (sides[i] !== side || sides[j] !== side) continue;
            const [a, b] = spanOf(items[i]);
            const [c, d] = spanOf(items[j]);
            expect(b <= c || d <= a, `step ${step}: ${i} and ${j} on ${side}`).toBe(true);
          }
    }
    expect(readFileSync("ui/src/components/reveal/stages.tsx", "utf-8")).toContain("placeAxisLabels(");
  });
});

// Iteration 5: the formatter on every surface B4 owns. F-05-88: the national address story line
// showed approval at the moment the order ran (41) while the month ended elsewhere. F-05-81: the
// reveal's approval caption left the start out of its low and high (Priya: "start 56, low 65").
describe("the formatter on the month's surfaces (F-05-88, F-05-81)", () => {
  it("a story line names a month stat by the move's change or the month-end level, never a mid-month level", async () => {
    const { storyFigures } = await import("../ui/src/lib/debrief.js");
    const facts = [{ label: "Approval", before: 38.2, after: 41.4, good: true }];
    expect(storyFigures("You address the nation from your desk. Approval climbs to 41.", facts, { approval: 39.2 })).toBe("You address the nation from your desk. Approval climbs by 3.");
    expect(storyFigures("Prime time, every channel: your message lands. Approval 41, legitimacy 60.", facts, { approval: 39.2, legitimacy: 61.4 })).toBe(
      "Prime time, every channel: your message lands. Approval +3, legitimacy 61%.",
    );
    expect(storyFigures("War. Approval rallies to 52; global tension hits 78.", [], { approval: 49.6, tension: 81 })).toBe("War. Approval rallies to 50%; global tension stands at 81.");
    expect(storyFigures("Approval rose from 40 to 43, and Iran's view of you fell from -100 to -92.")).toBe("Approval rose by 3, and Iran's view of you fell by 8.");
    expect(storyFigures("Long-run growth edges up to 1.27% a year.")).toBe("Long-run growth edges up to 1.3% a year.");
  });

  it("a proposed order's effects are whole, said with about; growth keeps one decimal (F-05-129)", async () => {
    const { previewDelta, proposalEffects } = await import("../ui/src/lib/month.js");
    const eff = (metric: string, delta: string, target = "United States") => ({ target, metric, delta, note: "" });
    // The engine's preview strings (src/core/preview.ts) through the one formatter
    expect(proposalEffects({ preview: { effects: [eff("Stability", "+5.9"), eff("Legitimacy", "+2.2")] } as never })).toBe("United States: Stability about +6 · United States: Legitimacy about +2");
    expect(previewDelta("-0.3%", "Growth")).toBe("about −0.3%");
    expect(previewDelta("+0.15 pts", "Growth trend")).toBe("+0.2 pts");
    expect(previewDelta("+5 to +7", "Relations")).toBe("+5 to +7");
    expect(previewDelta("+2.6 to +4.4", "Relations")).toBe("+3 to +4");
    expect(previewDelta("+0.3", "Approval")).toBe("a little up");
    expect(previewDelta("±0", "Approval")).toBe("±0");
    expect(previewDelta("→ WAR", "Status")).toBe("→ WAR");
    // No proposal line on the month's surfaces carries a decimal outside growth
    for (const d of ["+5.9", "-12.4", "+1.5", "-0.6", "+3.25 if peace"]) expect(previewDelta(d, "Stability"), d).not.toMatch(/\d\.\d/);
  });

  it("the cost note is whole, said with about, with a real minus", async () => {
    const { costWords } = await import("../ui/src/lib/numbers.js");
    expect(costWords("at a cost: Approval -2.4")).toBe("at a cost: approval about −2");
    expect(costWords("at a cost: Iran's view of you -0.3")).toBe("at a cost: Iran's view of you a little down");
  });

  it("a goal's figure agrees with its state at the threshold: just under, never a met-looking figure", async () => {
    const { goalNow, nowNeed } = await import("../ui/src/lib/goals.js");
    const c = (now: number, met: boolean) => ({ label: "Voters stay on side (approval 50%+)", short: "Voters stay on side", met, failed: false, bonus: false, now, need: 50, unit: "%" as const });
    expect(goalNow(c(49.96, false))).toBe("just under 50%");
    expect(goalNow(c(49.96, true))).toBe("50%");
    expect(goalNow(c(49.4, false))).toBe("49%");
    expect(goalNow(c(57.4, true))).toBe("57%");
    expect(nowNeed(c(49.6, false))).toBe("approval just under 50%, needs 50%");
  });

  it("the reveal's approval caption takes the start into its low and high", () => {
    const src = readFileSync("ui/src/components/reveal/stages.tsx", "utf-8");
    expect(src).toMatch(/low \{fmtLevel\(Math\.min\(a\.start, a\.min\)\)\}/);
    expect(src).toMatch(/high \{fmtLevel\(Math\.max\(a\.start, a\.max\)\)\}/);
  });
});
