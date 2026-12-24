// The decision scene's reading budget (layout.md 3.1 R-3 and R-4, 8.3; B2): before the first
// answer's label, in page order, at most 24 words (the kicker, the title, the ask, Background), and
// no sentence cut with an ellipsis anywhere on the scene or its cards. Server-rendered on the
// customers' seats (the real engine's month), no browser: the month 1 crisis, the mission move,
// and a month with a call.
import React, { createElement } from "../../ui/node_modules/react/index.js";
import { renderToStaticMarkup } from "../../ui/node_modules/react-dom/server.node.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildAdvice, deskImpact, missionStatus, suggestionImpact } from "../../src/core/advisors.js";
import { PC_CAP, politicalCapitalIncome } from "../../src/core/costs.js";
import { createDataLoader } from "../../src/core/data-loader.js";
import type { WorldState } from "../../src/core/types.js";

const loader = createDataLoader();
const textOf = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();

beforeEach(() => {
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
});

async function sceneOf(world: WorldState, key?: (keys: string[]) => string | undefined) {
  const store = await import("../../ui/src/store/gameStore.js");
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
    decisionChoices: {},
    reviewed: {},
    skipped: {},
    deskShown: true,
    pendingActions: [],
    agendaKey: null,
  });
  (React as unknown as { useSyncExternalStore: unknown }).useSyncExternalStore = (_s: unknown, get: () => unknown) => get();
  const { agendaItems } = await import("../../ui/src/lib/agenda.js");
  const keys = agendaItems().map((x) => x.key);
  const k = key ? key(keys) : keys[0];
  store.useGameStore.setState({ agendaKey: k ?? null });
  const { Thing } = await import("../../ui/src/components/desk/YourMove.js");
  return { key: k, html: renderToStaticMarkup(createElement(Thing)) };
}

/** The words before the first answer's label, the month 1 goal sentence and the coach left out. */
function wordsBefore(html: string): string[] {
  const at = html.search(/<button type="button" class="opt[ "]/);
  const head = html
    .slice(0, at < 0 ? html.length : at)
    .replace(/<p[^>]*data-mission-sentence[\s\S]*?<\/p>/g, " ")
    .replace(/<div[^>]*class="[^"]*mission-line[\s\S]*?<\/div>/g, " ")
    .replace(/<[^>]*class="[^"]*coach-bubble[\s\S]*?<\/(div|aside|section)>/g, " ")
    // the folded goal line (one line with See them, shown from fit 1) and the coach's one-line pill
    .replace(/<button[^>]*data-mission-fold[\s\S]*?<\/button>/g, " ")
    .replace(/<span[^>]*class="coach-pill[^"]*"[^>]*>[\s\S]*?<\/span>/g, " ")
    .replace(/<span class="sr-only">[\s\S]*?<\/span>/g, " ")
    // the picture is art, not text to read (its words are drawn, and hidden from readers)
    .replace(/<div class="sc-thumb"[^>]*>[\s\S]*?<\/div><div class="txt">/g, '<div class="txt">');
  return textOf(head).split(/\s+/).filter((w) => /[\p{L}\p{N}◆]/u.test(w));
}

const SEATS = [
  { name: "Hormuz Convoy, the United States", setup: { scenarioId: "2026", flashpointId: "hormuz-convoy", playerCountryId: "USA", seed: 4242 } },
  { name: "Ceasefire or Collapse, Ukraine", setup: { scenarioId: "2026", flashpointId: "ceasefire-or-collapse", playerCountryId: "UKR", seed: 7 } },
];

describe("the scene's reading budget", () => {
  for (const seat of SEATS) {
    it(`${seat.name}: the month 1 crisis and the mission move keep 24 words before the first answer, none cut`, async () => {
      const world = loader.newGame(seat.setup) as WorldState;
      for (const pick of [(k: string[]) => k.find((x) => x.startsWith("crisis:")), (k: string[]) => k.find((x) => x === "move")]) {
        const { key, html } = await sceneOf(world, pick);
        if (!key) continue;
        const words = wordsBefore(html);
        expect(words.length, `${key}: ${words.join(" ")}`).toBeLessThanOrEqual(24);
        expect(textOf(html), `${key}: a cut sentence`).not.toMatch(/…|\.\.\./);
      }
    });
  }
});

describe("a crisis let pass reads as let pass on every surface", () => {
  it("Hormuz Convoy, month 1: after Let it pass the Skip card, the Plan's slip and list and the review say 'Let pass: no answer, no effect', never Skipped nor an answer Execute sends", async () => {
    const world = loader.newGame(SEATS[0].setup) as WorldState;
    const { key } = await sceneOf(world, (k) => k.find((x) => x.startsWith("crisis:")));
    const store = await import("../../ui/src/store/gameStore.js");
    const { agendaItems, letPass } = await import("../../ui/src/lib/agenda.js");
    const { mayPass } = await import("../../ui/src/lib/month.js");
    const item = agendaItems().find((x) => x.key === key);
    expect(item?.decision && mayPass(world as never, item.decision)).toBe(true);
    if (!item) return;
    letPass(item);
    store.useGameStore.setState({ agendaKey: key ?? null });
    expect(store.useGameStore.getState().decisionChoices[item.decision?.id ?? ""]).toBeUndefined();
    const { Thing } = await import("../../ui/src/components/desk/YourMove.js");
    const { Plan } = await import("../../ui/src/components/desk/Plan.js");
    const { ReviewPage } = await import("../../ui/src/components/desk/ReviewPage.js");
    const scene = textOf(renderToStaticMarkup(createElement(Thing)));
    expect(scene).toContain("Let pass: no answer, no effect.");
    expect(scene).not.toMatch(/Skipped\.|Execute sends/);
    const rail = textOf(renderToStaticMarkup(createElement(Plan, { form: "rail" })));
    expect(rail).toContain("No answer, no effect Let pass: press to undo");
    expect(rail).not.toMatch(/Skipped/);
    const sheet = textOf(renderToStaticMarkup(createElement(Plan, { form: "sheet" })));
    expect(sheet).toContain(`Let pass (1)`);
    expect(sheet).toContain(`Let pass: ${item.title}`);
    expect(sheet).not.toMatch(/Skipped/);
    store.useGameStore.setState({ review: true });
    const review = textOf(renderToStaticMarkup(createElement(ReviewPage)));
    expect(review).toContain("You let pass (1)");
    expect(review).not.toMatch(/You skipped|Skipped/);
  });
});

describe("the mission move's slip shows its order's price", () => {
  it("Fire on the Nile, month 1: a priced move (National address) reads its ◆ on the Plan's slip, as the capital line spends it; a free one (Soft policing) reads Free", async () => {
    const world = loader.newGame({ scenarioId: "2026", flashpointId: "fire-on-the-nile", playerCountryId: "SDN", seed: 7 }) as WorldState;
    await sceneOf(world, (k) => k.find((x) => x === "move"));
    const store = await import("../../ui/src/store/gameStore.js");
    const { agendaItems } = await import("../../ui/src/lib/agenda.js");
    const { pcCost } = await import("../../ui/src/lib/actions.js");
    const { Plan } = await import("../../ui/src/components/desk/Plan.js");
    const move = agendaItems().find((x) => x.key === "move");
    expect(move?.yourCall).toBeDefined();
    let priced = 0;
    let free = 0;
    for (const card of move?.yourCall?.cards ?? []) {
      if (!card.action) continue;
      const cost = pcCost(card.action.type);
      store.useGameStore.setState({ pendingActions: [{ ...card.action, label: card.label, origin: "staff", why: "" }] as never });
      const rail = textOf(renderToStaticMarkup(createElement(Plan, { form: "rail" })));
      const slip = `${move?.title} ${card.label} Your pick ${cost ? `◆ ${cost}` : "Free"}`;
      expect(rail, `${card.label}: ${rail.slice(0, 400)}`).toContain(slip);
      if (cost) {
        priced++;
        expect(rail).toContain(`◆ ${cost} spent`);
      } else free++;
    }
    expect(priced).toBeGreaterThan(0);
    expect(free).toBeGreaterThan(0);
  });

  it("Hormuz Convoy, month 1: an answer with a mission price (Hit the IRGC navy now) reads its ◆ on its slip, as the capital line spends it; a free one reads Free", async () => {
    const world = loader.newGame({ scenarioId: "2026", flashpointId: "hormuz-convoy", playerCountryId: "USA", seed: 4242 }) as WorldState;
    await sceneOf(world);
    const store = await import("../../ui/src/store/gameStore.js");
    const { agendaItems, chooseAnswer } = await import("../../ui/src/lib/agenda.js");
    const { Plan } = await import("../../ui/src/components/desk/Plan.js");
    const crisis = world.pendingDecisions[0];
    const item = agendaItems().find((x) => x.decision?.id === crisis?.id);
    expect(item).toBeDefined();
    if (!crisis || !item) return;
    const prices = store.useGameStore.getState().advice?.prices?.[crisis.id] ?? {};
    let priced = 0;
    let free = 0;
    for (const o of crisis.options) {
      chooseAnswer(item, o.id);
      const cost = Math.max(0, -(o.effects.pc ?? 0)) + (prices[o.id] ?? 0);
      const rail = textOf(renderToStaticMarkup(createElement(Plan, { form: "rail" })));
      expect(rail, `${o.label}: ${rail.slice(0, 300)}`).toContain(`${item.title} ${o.label} Your pick ${cost ? `◆ ${cost}` : "Free"}`);
      if (cost) {
        priced++;
        expect(rail).toContain(`◆ ${cost} spent`);
      } else free++;
    }
    expect(priced).toBeGreaterThan(0);
    expect(free).toBeGreaterThan(0);
  });
});
