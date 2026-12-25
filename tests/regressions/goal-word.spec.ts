// F-05-214: the result card's goal word ("Helps: A united home front" beside the big figure) read
// the whole month's change of the figure, not the answer's own effect, so an answer the desk tagged
// Helps for a goal could come back as Hurts for it (CO-UKR-MAYA1 month 10, Condemn publicly: Helps:
// A united home front on the desk, approval 45 to 44 this month and Hurts on the result card). The
// word follows the answer's own effect, and says nothing when the month's other changes went the
// other way. Guard: on every flashpoint control seat, every month of the staff play, every answer
// of every crisis and call whose desk tag names a goal is played with no orders (so the answer leads
// the card); where the result card leads with that answer and shows a goal word, the word never
// says the opposite of what the answer's tag said for that goal. The result card is rendered with
// react-dom/server on the desk's store (the DR-INT-2 pattern), no browser.
import React, { createElement } from "../../ui/node_modules/react/index.js";
import { renderToStaticMarkup } from "../../ui/node_modules/react-dom/server.node.js";
import { describe, expect, it, vi } from "vitest";
import { generateDeterministicIntents } from "../../src/agents/fallback.js";
import { buildAdvice, deskImpact, missionStatus, suggestionImpact } from "../../src/core/advisors.js";
import { politicalCapitalIncome, PC_CAP } from "../../src/core/costs.js";
import { TurnEngine } from "../../src/core/turn.js";
import type { WorldState } from "../../src/core/types.js";
import { staffMonth } from "../../scripts/policies.js";
import { FLASHPOINT_CONTROL, playControl } from "../fixtures/control.js";

vi.hoisted(() => {
  const noop = () => {};
  const store = { getItem: () => null, setItem: noop, removeItem: noop };
  Object.assign(globalThis, {
    window: { location: { search: "" }, innerWidth: 1440, innerHeight: 900, setTimeout, clearTimeout, matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }), addEventListener: noop, removeEventListener: noop },
    localStorage: store,
    sessionStorage: store,
  });
});

/** The goal word of the rendered result card ("Hurts: A united home front"), or null. */
async function goalWord(after: WorldState): Promise<{ word: "Helps" | "Hurts"; goal: string } | null> {
  const store = await import("../../ui/src/store/gameStore.js");
  const advice = buildAdvice(after);
  const me = after.countries.find((c) => c.id === after.playerCountryId);
  store.useGameStore.setState({
    worldState: after as never,
    saveId: "s1",
    pendingDecisions: after.pendingDecisions as never,
    advice: advice as never,
    missionImpact: deskImpact(after) as never,
    orderImpact: suggestionImpact(after, advice.suggestions) as never,
    objectiveStatus: missionStatus(after, advice.suggestions) as never,
    pcIncome: me ? politicalCapitalIncome(after, me) : 2,
    pcCap: PC_CAP,
    decisionChoices: {},
    reviewed: {},
    skipped: {},
    deskShown: true,
    pendingActions: [],
  });
  (React as unknown as { useSyncExternalStore: unknown }).useSyncExternalStore = (_s: unknown, get: () => unknown) => get();
  const { ResultCard } = await import("../../ui/src/scenes/ResultCard.js");
  const report = after.turnReport;
  if (!report) throw new Error("no report");
  const noop = () => {};
  const html = renderToStaticMarkup(
    createElement(ResultCard, { report: report as never, world: after as never, home: after.playerCountryId, onNext: noop, onEverything: noop, onPaper: noop }),
  );
  const m = /class="rc-big-word">(.*?)<\/span>/.exec(html);
  if (!m) return null;
  const text = m[1].replace(/<!-- -->/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").trim();
  const w = /^(Helps|Hurts): (.+)$/.exec(text);
  if (!w) throw new Error(`goal word not read: ${text}`);
  return { word: w[1] as "Helps" | "Hurts", goal: w[2] };
}

describe("F-05-214: the result card's goal word never contradicts the answer's tag", () => {
  it("F-05-214: every tagged answer on the flashpoint control seats, played with no orders", { timeout: 600_000 }, async () => {
    const engine = new TurnEngine();
    let compared = 0;
    let worded = 0;
    const wrong: string[] = [];
    for (const code of FLASHPOINT_CONTROL) {
      const game = playControl(code, "staff", 12);
      for (const month of game.months) {
        const before = month.before;
        if (before.gameOver) continue;
        const impacts = deskImpact(before);
        const base = staffMonth(before, "staff").decisions;
        const intents = generateDeterministicIntents(before);
        for (const d of before.pendingDecisions) {
          for (const o of d.options) {
            const impact = impacts[d.id]?.[o.id];
            if (!impact || !impact.links.length) continue;
            const decisions = [...base.filter((x) => x.decisionId !== d.id), { decisionId: d.id, optionId: o.id }];
            const after = engine.executeTurn(before, [], intents, decisions).newState;
            const report = after.turnReport;
            const ym = report?.yourMove;
            const item = ym?.ref === "decision" ? report?.decisions[ym.index] : undefined;
            if (!item || item.optionId !== o.id || item.title !== d.title) continue;
            compared++;
            const g = await goalWord(after);
            if (!g) continue;
            worded++;
            const status = missionStatus(after, buildAdvice(after).suggestions);
            const index = status.findIndex((s) => (s.short ?? s.label) === g.goal || s.label === g.goal);
            const said = impact.links.filter((l) => l.index === index).map((l) => l.effect);
            const against = g.word === "Hurts" ? said.includes("helps") : said.includes("hurts") || said.includes("breaks");
            if (against) wrong.push(`${code} month ${before.turn + 1}, "${d.title}": ${o.label} tagged ${said.join("/")} for ${g.goal}, the result card says ${g.word}`);
          }
        }
      }
    }
    // The guard must compare enough cards to mean something, including cards that show a word
    expect(compared, "answers that led their result card").toBeGreaterThan(100);
    expect(worded, "of those, cards with a goal word").toBeGreaterThan(10);
    expect(wrong, wrong.slice(0, 6).join("\n")).toEqual([]);
  });
});
