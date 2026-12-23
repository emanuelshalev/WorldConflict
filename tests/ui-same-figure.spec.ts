import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "../ui/node_modules/react/index.js";
import { renderToStaticMarkup } from "../ui/node_modules/react-dom/server.node.js";
// The UI modules read the window when they load (the layout store): a 2560x1440 screen, where All
// the figures opens at once
vi.hoisted(() => {
  const noop = () => {};
  const store = { getItem: () => null, setItem: noop, removeItem: noop };
  Object.assign(globalThis, {
    window: { location: { search: "" }, innerWidth: 2560, innerHeight: 1440, setTimeout, clearTimeout, matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }), addEventListener: noop, removeEventListener: noop },
    localStorage: store,
    sessionStorage: store,
  });
});
import { buildAdvice, missionStatus } from "../src/core/advisors.js";
import type { WorldState } from "../src/core/types.js";
import { FLASHPOINT_CONTROL, playControl } from "./fixtures/control.js";
import type { TurnReport, WorldState as UiWorld } from "../ui/src/store/gameStore.js";
import { fmtLevel, fmtPair, shareFacts, shownValue } from "../ui/src/lib/numbers.js";
import { goalNow, goalValue } from "../ui/src/lib/goals.js";
import { buildPages, yourMoveCard } from "../ui/src/lib/debrief.js";
import { bigFigure, capitalLine, figureText, monthEndOf, monthFigures, moveLine, resultChips } from "../ui/src/lib/resultChips.js";

/**
 * One figure for one fact after Execute (iteration 5, architecture 11.3 B4; F-05-93, F-05-88): the
 * month's approval reads the same on the state band, the result card (its big figure, All the
 * figures, the chart's chips), the mission line and sheet and the paper, and agrees with the goal's
 * state between 49.5 and 50.49. An answer's own before and after for a fact the month keeps a total
 * of is never shown beside the month's figure; it shows as the move's part, "about +8, from this".
 * Played on the flashpoint control seeds (D-76), every month of the full one-press policy.
 */

const ui = (p: string) => readFileSync(`ui/src/${p}`, "utf-8");
const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

type Month = { code: string; after: WorldState; report: TurnReport; world: UiWorld };
let cached: Month[] | null = null;
function months(): Month[] {
  if (cached) return cached;
  cached = FLASHPOINT_CONTROL.flatMap((code) =>
    playControl(code, "chief").months.flatMap((m) => (m.after.turnReport ? [{ code, after: m.after, report: m.after.turnReport as never as TurnReport, world: m.after as never as UiWorld }] : [])),
  );
  return cached;
}
const bandApproval = (w: WorldState) => `${Math.round(w.countries.find((c) => c.id === w.playerCountryId)?.approval ?? 0)}%`;

describe("the month's figures, each fact once (lib/resultChips)", () => {
  const world = {
    playerCountryId: "USA",
    globalTension: 81,
    countries: [
      { id: "USA", name: "United States" },
      { id: "IRN", name: "Iran" },
      { id: "OMN", name: "Oman" },
    ],
  } as never as UiWorld;
  const report = {
    turn: 3,
    deltas: { approval: { before: 44.2, after: 41.6 }, stability: { before: 60, after: 60.2 }, score: { before: 410, after: 433 } },
    relations: [{ id: "IRN", before: -100, after: -91 }],
    yourView: [
      { id: "IRN", before: -80, after: -76 },
      { id: "OMN", before: 30, after: 34 },
    ],
    tension: { before: 78 },
    wars: [],
    decisions: [
      {
        title: "Hormuz",
        choice: "Answer quietly through Oman",
        kind: "CRISIS",
        attended: true,
        headline: "Quiet channel",
        status: "DONE",
        facts: [
          { label: "Iran's view of you", before: -100, after: -92 },
          { label: "Approval", before: 44.2, after: 39.4, unit: "%" },
        ],
      },
    ],
    orders: [],
    causes: [],
    yourMove: { ref: "decision", index: 0 },
  } as never as TurnReport;

  it("each country's view once: their view of you, your own view only where they have none", () => {
    const f = monthFigures(report, world);
    expect(f.map((x) => x.key)).toEqual(["approval", "stability", "view:IRN", "yours:OMN", "tension", "score"]);
    expect(f.find((x) => x.key === "tension")?.after).toBe(81);
  });

  it("F-05-93: the answer's own pair becomes the month-end figure on the big figure and the chips", () => {
    const figures = monthFigures(report, world);
    const own = yourMoveCard(report);
    expect(own?.facts.length).toBeGreaterThan(0);
    const big = bigFigure(own?.facts ?? [], figures, world);
    expect(big?.figure.key).toBe("view:IRN");
    expect(figureText(big!.figure)).toBe("Iran's view −100 → −91");
    const chips = resultChips(report, world, figures);
    expect(chips.map((c) => c.text)).toContain("Iran's view −100 → −91");
    expect(chips.map((c) => c.text)).toContain("Approval 44% → 42%");
    for (const c of chips) expect(c.text).not.toMatch(/−92|39%/);
    // the lead move's facts first, each with the "done" style; the score stays off the chart
    expect(chips[0].rank).toBe(0);
    expect(chips.every((c) => c.style === "done" && !c.id.includes("score"))).toBe(true);
    // a stat whose shown figure did not move stays in All the figures, not on the chart
    expect(chips.some((c) => c.id === "result:stability")).toBe(false);
  });

  it("the move's own part shows only as 'about', from this", () => {
    const shared = shareFacts([
      { label: "Iran's view of you", before: -100, after: -92 },
      { label: "Your view of Oman", before: 30, after: 34 },
      { label: "Mobilization", before: 40, after: 55, unit: "%" },
    ] as never);
    expect(shared.map((f) => !!f.share)).toEqual([true, true, false]);
    const tsx = ui("scenes/debriefParts.tsx");
    expect(tsx).toContain("fmtForecast(f.after - f.before, f.unit)");
    expect(ui("scenes/MonthDebrief.tsx")).toContain("from this ${fmtForecast(");
  });

  it("monthEndOf maps the engine's labels and leaves the facts the month keeps no total of", () => {
    const figures = monthFigures(report, world);
    expect(monthEndOf({ label: "Approval" }, figures, world)?.key).toBe("approval");
    expect(monthEndOf({ label: "Global tension" }, figures, world)?.key).toBe("tension");
    expect(monthEndOf({ label: "Your view of Oman" }, figures, world)?.key).toBe("yours:OMN");
    expect(monthEndOf({ label: "Your view of Iran" }, figures, world)?.key).toBe("view:IRN");
    expect(monthEndOf({ label: "Mobilization" }, figures, world)).toBeNull();
  });

  it("the first line is the player's move; the capital in one line", () => {
    expect(moveLine(report)).toEqual({ line: "You chose: Answer quietly through Oman.", kicker: null, left: false });
    const withYou = { ...report, decisions: [{ ...report.decisions[0], you: "You answered Iran quietly, through Oman" }] } as never as TurnReport;
    expect(moveLine(withYou)).toEqual({ line: "You answered Iran quietly, through Oman.", kicker: "You chose: Answer quietly through Oman", left: false });
    expect(capitalLine({ start: 3, spent: 2, income: 3, earned: [{ amount: 1 }], lost: 0 })).toBe("◆ 1 left. Next month +3, and +1: goal met.");
    expect(capitalLine({ start: 2, spent: 0, income: 2, earned: [], lost: 0 })).toBe("◆ 2 left. Next month +2.");
    expect(capitalLine(undefined)).toBeNull();
  });
});

describe("the goal agrees with the shown figure between 49.5 and 50.49", () => {
  const goal = (now: number, met: boolean) => ({ label: "Voters stay on side", unit: "%", now, need: 50, met, failed: false, bonus: false }) as never;
  it.each([
    [49.4, false, "49%"],
    [49.5, false, "just under 50%"],
    [49.96, false, "just under 50%"],
    [50, true, "50%"],
    [50.49, true, "50%"],
    // B1 may let the goal test the shown figure: then 49.6 is met and reads 50%
    [49.6, true, "50%"],
  ])("approval %f (met %s) reads %s", (now, met, text) => {
    expect(goalNow(goal(now, met))).toBe(text);
  });
});

describe("one figure for one fact on engine months (F-05-93, F-05-88)", () => {
  it("the band, the result's figures and chips, the mission and the paper read the month's approval alike", () => {
    let checked = 0;
    let bigs = 0;
    for (const { code, after, report, world } of months()) {
      const at = `${code} month ${after.turn}`;
      const band = bandApproval(after);
      const figures = monthFigures(report, world);
      const appr = figures.find((f) => f.key === "approval");
      expect(appr, at).toBeTruthy();
      // the result card (big figure, All the figures), the chart's chip and the paper's figure
      expect(fmtLevel(appr!.after, "%"), at).toBe(band);
      expect(fmtLevel(report.deltas.approval.after, "%"), `${at}: the paper`).toBe(band);
      // each fact once, each country's view once
      const keys = figures.map((f) => f.key);
      expect(new Set(keys).size, at).toBe(keys.length);
      const views = keys.filter((k) => /^(view|yours):/.test(k)).map((k) => k.split(":")[1]);
      expect(new Set(views).size, at).toBe(views.length);
      expect(figures.find((f) => f.key === "tension")?.after ?? after.globalTension, at).toBe(after.globalTension);
      // the move's own facts: the chips and the big figure carry the month-end pair, never its own
      const own = yourMoveCard(report);
      const chips = resultChips(report, world, figures);
      for (const f of own?.facts ?? []) {
        const end = monthEndOf(f, figures, world);
        if (!end || end.key === "score") continue;
        const chip = chips.find((c) => c.id === `result:${end.key}`);
        expect(chip?.text, `${at}: ${f.label}`).toBe(figureText(end));
        const mine = fmtPair(f.before, f.after, end.unit);
        if (mine !== fmtPair(end.before, end.after, end.unit)) expect(chip?.text, `${at}: ${f.label}`).not.toContain(mine);
      }
      const big = bigFigure(own?.facts ?? [], figures, world);
      const bigEnd = big ? monthEndOf(big.own, figures, world) : null;
      if (big && bigEnd) {
        expect(big.figure, at).toBe(bigEnd);
        bigs++;
      }
      // the mission line and the sheet: the approval goal's figure is the band's, and its words
      // agree with its state ("just under 50%" when the shown figure reaches the need unmet)
      const status = missionStatus(after, buildAdvice(after).suggestions);
      const conds = [...(after.objective?.primary ?? []), ...(after.objective?.bonus ?? [])];
      for (const c of status) {
        const cond = conds.find((x) => x.label === c.label);
        if (cond?.kind !== "STAT_MIN" || c.now === undefined || c.need === undefined) continue;
        const now = goalValue(c as never, world) ?? c.now;
        if ((cond.stat ?? "approval") === "approval") expect(fmtLevel(now, "%"), `${at}: the mission`).toBe(band);
        const words = goalNow(c as never, world) ?? "";
        if (c.met) expect(shownValue(now), `${at}: ${c.label} met`).toBeGreaterThanOrEqual(shownValue(c.need));
        else if (!c.failed && shownValue(now) >= shownValue(c.need)) expect(words, `${at}: ${c.label}`).toMatch(/^just under /);
      }
      // F-05-88: no story line on the result's pages names a mid-month level of a month stat
      const end: Record<string, number> = {};
      for (const k of ["approval", "stability", "legitimacy"]) if (report.deltas[k]) end[k] = shownValue(report.deltas[k].after);
      const lines = buildPages(report, world)
        .flatMap((p) => p.cards)
        .flatMap((c) => [c.headline, ...c.lines.map((l) => l.text)]);
      for (const t of lines)
        for (const m of t.matchAll(/\b(approval|stability|legitimacy)\s+(?:climbs|slips|rallies|slides|hits|eases|rises|falls|stands at)(?:\s+to)?\s+(\d+)(?!\.\d)/gi))
          if (end[m[1].toLowerCase()] !== undefined) expect(Number(m[2]), `${at}: "${t}"`).toBe(end[m[1].toLowerCase()]);
      checked++;
    }
    expect(checked, "months checked").toBeGreaterThanOrEqual(30);
    expect(bigs, "months whose big figure is a month-end figure").toBeGreaterThanOrEqual(5);
  });

  it("the rendered result card shows the band's approval in All the figures and the month-end pair as its big figure", async () => {
    const store = await import("../ui/src/store/gameStore.js");
    const { ResultCard } = await import("../ui/src/scenes/ResultCard.js");
    let rendered = 0;
    for (const { code, after, report, world } of months().filter((_, i) => i % 4 === 0)) {
      const at = `${code} month ${after.turn}`;
      store.useGameStore.setState({ worldState: world, saveId: "s1", objectiveStatus: missionStatus(after, buildAdvice(after).suggestions) as never });
      const noop = () => {};
      const text = textOf(renderToStaticMarkup(createElement(ResultCard, { report, world, home: after.playerCountryId, onNext: noop, onEverything: noop, onPaper: noop })));
      const figures = monthFigures(report, world);
      const appr = figures.find((f) => f.key === "approval")!;
      expect(text, at).toContain(`Approval ${fmtPair(appr.before, appr.after, "%")}`);
      const big = bigFigure(yourMoveCard(report)?.facts ?? [], figures, world);
      if (big) expect(text, at).toContain(fmtPair(big.figure.before, big.figure.after, big.figure.unit));
      expect(text, at).toContain("Next month");
      expect(text, at).toContain("Read the paper");
      rendered++;
    }
    expect(rendered).toBeGreaterThanOrEqual(8);
  });

  it("every surface reads the month's figure through the shared formatter", () => {
    // the band (B3) shows the rounded level; the result, the mission, the sheet and the paper share lib/numbers
    expect(ui("components/StateBand.tsx")).toMatch(/fmtLevel\(me\.approval|Math\.round\(me\.approval\)/);
    expect(ui("scenes/ResultCard.tsx")).toContain("monthFigures(report, world)");
    expect(ui("scenes/ResultCard.tsx")).toContain("goalNow(mm.c, world)");
    expect(ui("lib/goals.ts")).toMatch(/nowNeed[\s\S]*goalNow\(c, world\)/);
    expect(ui("components/Drawers.tsx")).toContain("levelChange(");
    expect(ui("components/Chronicle.tsx")).toContain("fmtLevel(d.after, unit)");
    expect(ui("components/Chronicle.tsx")).toContain("storyFigures(raw");
  });
});
