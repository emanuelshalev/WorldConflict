// F-05-206: the state band's "+N a month" is next month's refill as the engine computes it (the
// payload's pcIncome, from politicalCapitalIncome), never a copy of the rule on the screen. The copy
// said 3 for every Flashpoint month, so from month 7 the band read "+3 a month" while the engine
// refilled 2 and the Plan and the capital panel said "+2 next month". Rendered with react-dom/server
// on the desk's store (the DR-INT-2 pattern), no browser, on a control seat played six months.
import React, { createElement } from "../../ui/node_modules/react/index.js";
import { renderToStaticMarkup } from "../../ui/node_modules/react-dom/server.node.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildAdvice, missionStatus } from "../../src/core/advisors.js";
import { FLASHPOINT_RICH_MONTHS, PC_CAP, politicalCapitalIncome } from "../../src/core/costs.js";
import type { WorldState } from "../../src/core/types.js";
import { newControlWorld, playControl } from "../fixtures/control.js";

const SEAT = "CA-USA-OLIV1";

const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

function stubBrowser(width = 1920, height = 1080) {
  vi.stubGlobal("window", {
    location: { search: "" },
    innerWidth: width,
    innerHeight: height,
    setTimeout,
    clearTimeout,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
  });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
}

/** The band's text on the desk's store for this world, with the payload's refill as given. */
async function bandText(world: WorldState, pcIncome: number): Promise<string> {
  const store = await import("../../ui/src/store/gameStore.js");
  const advice = buildAdvice(world);
  store.useGameStore.setState({
    worldState: world as never,
    saveId: "s1",
    pendingDecisions: world.pendingDecisions as never,
    advice: advice as never,
    objectiveStatus: missionStatus(world, advice.suggestions) as never,
    pcIncome,
    pcCap: PC_CAP,
    decisionChoices: {},
    reviewed: {},
    skipped: {},
    deskShown: true,
    pendingActions: [],
  });
  // react-dom/server reads the server snapshot (zustand: the store's initial state): render the
  // live state instead, so the band shows the world set above
  (React as unknown as { useSyncExternalStore: unknown }).useSyncExternalStore = (_s: unknown, get: () => unknown) => get();
  const { StateBand } = await import("../../ui/src/components/StateBand.js");
  return textOf(renderToStaticMarkup(createElement(StateBand)));
}

const income = (world: WorldState) => {
  const me = world.countries.find((c) => c.id === world.playerCountryId);
  if (!me) throw new Error("no player");
  return politicalCapitalIncome(world, me);
};

describe("F-05-206: the state band's refill is the engine's", () => {
  beforeEach(() => {
    vi.resetModules();
    stubBrowser();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("F-05-206: a Flashpoint at month 7 (turn 6), the payload's refill 2, reads +2 a month on the band", async () => {
    const world = playControl(SEAT, "staff", FLASHPOINT_RICH_MONTHS).final;
    expect(world.mode).toBe("FLASHPOINT");
    expect(world.gameOver, "the seat must still be playing at month 7").toBeFalsy();
    expect(world.turn).toBe(6);
    expect(income(world)).toBe(2);
    const text = await bandText(world, income(world));
    expect(text).toContain("+2 a month");
    expect(text).not.toContain("+3 a month");
  });

  it("F-05-206: in month 1 the payload's refill 3 reads +3 a month, so the band follows the payload both ways", async () => {
    const world = newControlWorld(SEAT);
    expect(income(world)).toBe(3);
    const text = await bandText(world, income(world));
    expect(text).toContain("+3 a month");
    expect(text).not.toContain("+2 a month");
  });
});
