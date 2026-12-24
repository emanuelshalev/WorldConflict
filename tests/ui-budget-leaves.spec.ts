// The band's capital preview (iteration 5 layout.md 5.2, "3 → 1"): leavesIf says what choosing an
// answer or adding an order would leave, by the band's own rule (budgetStatus), with the answer in
// place of that card's current choice, never added to it.
import React from "../ui/node_modules/react/index.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildAdvice, deskImpact, missionStatus, suggestionImpact } from "../src/core/advisors.js";
import { politicalCapitalIncome, PC_CAP } from "../src/core/costs.js";
import { createDataLoader } from "../src/core/data-loader.js";
import type { WorldState } from "../src/core/types.js";

const loader = createDataLoader();

function stubBrowser() {
  vi.stubGlobal("window", {
    location: { search: "" },
    innerWidth: 1920,
    innerHeight: 1080,
    setTimeout,
    clearTimeout,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
  });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
}

async function desk(world: WorldState, choices: Record<string, string> = {}) {
  const store = await import("../ui/src/store/gameStore.js");
  const advice = buildAdvice(world);
  const me = world.countries.find((c) => c.id === world.playerCountryId);
  store.useGameStore.setState({
    worldState: world as never,
    saveId: "s1",
    pendingDecisions: world.pendingDecisions as never,
    advice: advice as never,
    missionImpact: deskImpact(world) as never,
    orderImpact: suggestionImpact(world, advice.suggestions) as never,
    objectiveStatus: missionStatus(world, advice.suggestions) as never,
    pcIncome: me ? politicalCapitalIncome(world, me) : 2,
    pcCap: PC_CAP,
    decisionChoices: choices,
    reviewed: {},
    skipped: {},
    pendingActions: [],
  });
  (React as unknown as { useSyncExternalStore: unknown }).useSyncExternalStore = (_s: unknown, get: () => unknown) => get();
  return store;
}

describe("leavesIf: what choosing would leave", () => {
  beforeEach(() => {
    vi.resetModules();
    stubBrowser();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("an answer leaves the band's figure with that answer in place of the card's choice; an order leaves its cost less", async () => {
    // Hormuz Convoy as the United States, seed 4242 (the visual baselines' game), month 1
    const world = loader.newGame({ scenarioId: "2026", playerCountryId: "USA", seed: 4242, mode: "FLASHPOINT", flashpointId: "hormuz-convoy" });
    const cards = [...world.pendingDecisions, ...(world.agenda ?? [])];
    const paid = cards.flatMap((d) => d.options.filter((o) => (o.effects.pc ?? 0) < 0).map((o) => ({ d, o })));
    expect(paid.length, "the month must offer an answer that costs capital").toBeGreaterThan(0);
    const { d, o } = paid[0];

    const store = await desk(world);
    const budget = await import("../ui/src/lib/budget.js");
    const left0 = budget.budgetStatus()?.pc.left ?? Number.NaN;
    const swapped = { ...store.useGameStore.getState(), decisionChoices: { [d.id]: o.id } };
    const expected = budget.budgetStatus(swapped)?.pc.left;
    expect(budget.leavesIf({ decisionId: d.id, optionId: o.id })).toBe(expected);
    expect(expected).toBeLessThan(left0);

    // With that answer chosen, choosing it again leaves the same figure, and the free answer gives it back
    store.useGameStore.setState({ decisionChoices: { [d.id]: o.id } });
    const left1 = budget.budgetStatus()?.pc.left;
    expect(budget.leavesIf({ decisionId: d.id, optionId: o.id })).toBe(left1);
    const free = d.options.find((x) => (x.effects.pc ?? 0) >= 0 && x.id !== o.id);
    if (free) expect(budget.leavesIf({ decisionId: d.id, optionId: free.id })).toBe(budget.budgetStatus({ ...store.useGameStore.getState(), decisionChoices: { [d.id]: free.id } })?.pc.left);

    // An order: the figure less its cost (a 2-capital airstrike)
    const { pcCost } = await import("../ui/src/lib/actions.js");
    expect(pcCost("MILITARY_AIRSTRIKE")).toBeGreaterThan(0);
    expect(budget.leavesIf({ orderType: "MILITARY_AIRSTRIKE" })).toBe((left1 ?? 0) - pcCost("MILITARY_AIRSTRIKE"));
    // The store's choices are untouched by asking
    expect(store.useGameStore.getState().decisionChoices).toEqual({ [d.id]: o.id });
  });
});

// The month's rules, the lever as tuned: a goal pays its +1 once, when it is still met two months
// after it was met. The engine marks the goals that can still pay (`pays`) and keeps the goals held
// a month (`director.goalsHeld`); the capital panel names those due at Execute.
describe("goalsThatPay and goalsDue: the earning line's goals", () => {
  beforeEach(() => {
    vi.resetModules();
    stubBrowser();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("a goal held a month and still met is due at Execute; one not met yet can still pay; one that paid is neither", async () => {
    const store = await import("../ui/src/store/gameStore.js");
    const budget = await import("../ui/src/lib/budget.js");
    const state = {
      ...store.useGameStore.getState(),
      worldState: { director: { goalsWon: [1], goalsHeld: [0, 2] } } as never,
      objectiveStatus: [
        { label: "Approval of 56%+", short: "voters stay on side", met: true, failed: false, bonus: false, pays: true },
        { label: "Relations with UAE of 66+", short: "the Gulf trusts you", met: false, failed: false, bonus: false, pays: true },
        { label: "Relations with Israel of 61+", short: "Israel stays on side", met: true, failed: false, bonus: false },
      ],
    };
    expect(budget.goalsThatPay(state).map((g) => g.short)).toEqual(["voters stay on side", "the Gulf trusts you"]);
    expect(budget.goalsDue(state).map((g) => g.short)).toEqual(["voters stay on side"]);
    // A goal won only last month is not due yet; an older save has no goalsHeld: nothing is due
    expect(budget.goalsDue({ ...state, worldState: { director: {} } as never })).toEqual([]);
  });
});
