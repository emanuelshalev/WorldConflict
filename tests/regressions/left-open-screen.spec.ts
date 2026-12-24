import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import React, { createElement } from "../../ui/node_modules/react/index.js";
import { renderToStaticMarkup } from "../../ui/node_modules/react-dom/server.node.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { WorldState } from "../../src/core/types.js";

/**
 * F-05-159 (worse than main): since the pick and Skip moved to the desk's own answers, a card the
 * player left alone or skipped reached the engine as an ordinary answer, so the result card said
 * "You chose: X", the paper "decided: X" and the debrief "You: X", breaking iteration 4's Left-open
 * rule on the screen's path (F-04-2's guards played the harness, which sent no answer at all).
 *
 * This plays the screen's own path end to end: the month opened by setupMonth on the new game's
 * payload, the card left alone, skipped or its default pressed with the desk's handlers, Execute
 * (gameStore executeTurn) posting to the real turn route, and the surfaces read from what comes
 * back. Left alone and skipped read Left open everywhere; a pressed default is a choice.
 */

const dir = mkdtempSync(join(tmpdir(), "wc-left-open-"));
process.env.DB_DRIVER = "json";
process.env.SAVES_DIR = dir;

let app: FastifyInstance;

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

beforeAll(async () => {
  vi.stubGlobal("window", {
    location: { search: "" },
    innerWidth: 1440,
    innerHeight: 900,
    setTimeout,
    clearTimeout,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
  });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0 });
  // The screen's fetch goes to the real routes
  vi.stubGlobal("fetch", async (url: string, init?: { method?: string; body?: string }) => {
    const res = await app.inject({ method: (init?.method ?? "GET") as "GET", url: String(url), payload: init?.body ? JSON.parse(init.body) : undefined });
    return { status: res.statusCode, ok: res.statusCode < 400, json: async () => res.json() };
  });
  const { gameRoutes } = await import("../../src/api/routes/game.js");
  app = Fastify({ logger: false });
  await app.register(gameRoutes, { prefix: "/api" });
  await app.ready();
  // react-dom/server reads the server snapshot (zustand: the store's initial state): render the live state
  (React as unknown as { useSyncExternalStore: unknown }).useSyncExternalStore = (_s: unknown, get: () => unknown) => get();
});
afterAll(async () => {
  vi.unstubAllGlobals();
  await app?.close();
  rmSync(dir, { recursive: true, force: true });
});

type Way = "left alone" | "skipped" | "default pressed";

/** One month on the screen's path: the first crisis handled one way, then Execute. */
async function screenMonth(seat: Record<string, unknown>, way: Way) {
  const store = await import("../../ui/src/store/gameStore.js");
  const { setupMonth } = await import("../../ui/src/lib/month.js");
  const { agendaItems, chooseAnswer, skipItem } = await import("../../ui/src/lib/agenda.js");
  const started = (await app.inject({ method: "POST", url: "/api/new-game", payload: seat })).json();
  expect(started.success).toBe(true);
  store.useGameStore.setState({ chiefCalls: false, staffOrders: false, monthKey: null, gameOver: null, decisionChoices: {}, reviewed: {}, skipped: {}, pendingActions: [] } as never);
  store.useGameStore.getState().applyServerPayload(started, started.saveId);
  store.useGameStore.setState({ saveId: started.saveId });
  await setupMonth();
  const world = store.useGameStore.getState().worldState as unknown as WorldState;
  const crisis = world.pendingDecisions[0];
  expect(crisis, "the month opens on a crisis").toBeDefined();
  const answer = crisis.options.find((o) => o.id === crisis.defaultOptionId) ?? crisis.options[0];
  const item = agendaItems().find((x) => x.decision?.id === crisis.id);
  expect(item).toBeDefined();
  if (item && way === "skipped") skipItem(item);
  if (item && way === "default pressed") chooseAnswer(item, answer.id);
  // What Execute posts, as the turn route receives it
  const posted: Array<{ decisionId: string; optionId: string; left?: boolean }> = [];
  const fetchNow = globalThis.fetch;
  vi.stubGlobal("fetch", async (url: string, init?: { method?: string; body?: string }) => {
    if (String(url).endsWith("/turn") && init?.body) posted.push(...JSON.parse(init.body).decisions);
    return fetchNow(url, init as never);
  });
  await store.executeTurn();
  vi.stubGlobal("fetch", fetchNow);
  const st = store.useGameStore.getState();
  expect(st.error, "Execute ran").toBeFalsy();
  const after = st.worldState as unknown as WorldState;
  expect(after.turn).toBe(world.turn + 1);
  return { store, after, crisis, label: answer.label, sent: posted.find((d) => d.decisionId === crisis.id) };
}

async function surfaces(after: WorldState) {
  const report = after.turnReport;
  if (!report) throw new Error("no report");
  const { ResultCard } = await import("../../ui/src/scenes/ResultCard.js");
  const { buildPages } = await import("../../ui/src/lib/debrief.js");
  const noop = () => {};
  const card = textOf(
    renderToStaticMarkup(createElement(ResultCard, { report: report as never, world: after as never, home: after.playerCountryId, onNext: noop, onEverything: noop, onPaper: noop })),
  );
  const paper = after.newspaper.map((n) => `${n.headline} ${n.description}`).join(" | ");
  const debrief = JSON.stringify(buildPages(report as never, after as never));
  return { card, paper, debrief, report };
}

const SEATS: Array<Record<string, unknown>> = [
  { scenarioId: "2026", flashpointId: "fire-on-the-nile", playerCountryId: "SDN", seed: 7 },
  { scenarioId: "2026", flashpointId: "hormuz-convoy", playerCountryId: "USA", seed: 4242 },
];

describe("a card left on the desk reads Left open on every surface", () => {
  for (const seat of SEATS) {
    for (const way of ["left alone", "skipped"] as const) {
      it(`${seat.flashpointId}, month 1, the crisis ${way}: Execute sends it left, and the result card, the paper and the debrief say Left open`, async () => {
        const { after, label, sent } = await screenMonth(seat, way);
        expect(sent, "the screen sends the card's answer").toBeDefined();
        const { card, paper, debrief, report } = await surfaces(after);
        const d = report.decisions.find((x) => x.kind === "CRISIS");
        expect(d?.choice).toBe(`${label} (no decision taken)`);
        expect(card, card.slice(0, 300)).toContain(`Left open: ${label}.`);
        expect(card).not.toContain(`You chose: ${label}`);
        expect(paper, paper.slice(0, 400)).toContain(`decided: ${label} (by default).`);
        expect(debrief).toContain(`Left open: ${label}`);
        expect(debrief).toContain(`You left it open: ${label} went ahead by default`);
        expect(debrief).not.toContain(`"You: ${label}"`);
        expect(sent?.left, "marked left").toBe(true);
      });
    }
    it(`${seat.flashpointId}, month 1, the crisis's default pressed: a choice, You chose everywhere, never Left open`, async () => {
      const { after, label, sent } = await screenMonth(seat, "default pressed");
      const { card, paper, debrief, report } = await surfaces(after);
      expect(report.decisions.find((x) => x.kind === "CRISIS")?.choice).toBe(label);
      expect(card, card.slice(0, 300)).toContain(`You chose: ${label}`);
      expect(card).not.toContain("Left open");
      expect(paper, paper.slice(0, 400)).toContain(`decided: ${label}.`);
      expect(debrief).toContain(`You: ${label}`);
      expect(debrief).not.toContain(`Left open: ${label}`);
      expect(sent?.left, "a pressed default is not left").toBeUndefined();
    });
  }
});
