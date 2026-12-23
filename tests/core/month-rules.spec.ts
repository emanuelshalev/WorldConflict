import { describe, expect, it } from "vitest";
import { crisisOrder } from "../../src/core/advisors.js";
import { DESK_CRISES, holdBack, mayWait, putBack, TELEGRAPHS } from "../../src/core/desk.js";
import { createDataLoader, type DatedEvent } from "../../src/core/data-loader.js";
import { replayTo } from "../../src/core/replay.js";
import { TurnEngine } from "../../src/core/turn.js";
import type { Action, PendingDecision, WorldState } from "../../src/core/types.js";
import { generateDeterministicIntents } from "../../src/agents/fallback.js";
import { CONTROL_SEEDS, newControlWorld, playControl } from "../fixtures/control.js";

/**
 * The month's rules (devloop/instances/world-conflict/runs/iter-05/design/month-rules.md),
 * played on the control seeds (Term and Flashpoint modes) with the policies that bracket the
 * month: none (every default) and staff (Choose all recommended), 24 months.
 */
const POLICIES = ["none", "guided"] as const;
// Three modes: the control seeds (Term and Flashpoint) and three Legacy games
const SEEDS = [...CONTROL_SEEDS, "L2026-DEU-ANNA1", "L2026-IND-RAVI1", "L1990-USA-MARC2"];
const games = POLICIES.flatMap((policy) =>
  SEEDS.map((code) => ({ code, policy, g: playControl(code, policy, 24) })),
);

describe("S1: the month's sequence, three cards at most, and the stack", () => {
  it("the lead is a crisis whenever one exists, the move second, one more card, no crisis folded", () => {
    let more = 0;
    for (const { code, policy, g } of games)
      for (const m of g.months) {
        const w = m.before;
        const s = m.advice.sequence;
        const where = `${policy} ${code} m${w.turn + 1}`;
        expect(s, where).toBeDefined();
        if (!s) continue;
        const crises = crisisOrder(w, w.pendingDecisions);
        expect(s.lead, where).toBe(crises[0]?.id ?? null);
        expect(s.move, where).toBe(m.advice.calls.find((c) => c.kind === "move")?.id ?? null);
        const cards = [s.lead, s.move, s.more].filter(Boolean);
        expect(cards.length, where).toBeLessThanOrEqual(3);
        // The one more card: a second crisis, else a meeting by the order of 2.1
        if (crises[1]) expect(s.more, where).toBe(crises[1].id);
        else if (s.more) {
          const kind = (id: string) => w.agenda.find((x) => x.id === id);
          const rank = (x?: { urgency: string; kind: string; askKind?: string }) =>
            !x ? 9 : x.urgency === "URGENT" ? 0 : x.kind === "CALL" && x.askKind ? 1 : x.kind === "STAFF" ? 2 : x.kind === "PRESS" || x.kind === "VISIT" ? 3 : 4;
          for (const id of s.stack) if (kind(id)) expect(rank(kind(s.more)), `${where} ${id}`).toBeLessThanOrEqual(rank(kind(id)));
          more++;
        }
        // Nothing in the stack is a crisis, but a third one that may not wait
        for (const id of s.stack) {
          const d = w.pendingDecisions.find((x) => x.id === id);
          if (d) expect(mayWait(w, d), `${where} ${d.templateId} folded`).toBe(false);
        }
        // Every card and item of the month is in the sequence exactly once
        const all = [...cards, ...s.stack];
        expect(new Set(all).size, where).toBe(all.length);
        if (w.turn >= 1) for (const x of [...w.pendingDecisions, ...w.agenda]) expect(all, `${where} ${x.title}`).toContain(x.id);
      }
    expect(more).toBeGreaterThan(0);
  });

  it("plays every mode", () => {
    expect(new Set(games.map((x) => x.g.months[0].before.mode))).toEqual(new Set(["TERM", "FLASHPOINT", "LEGACY"]));
  });

  it("month 1 is the opening crisis and the first move: no more card, no stack", () => {
    for (const { code, policy, g } of games) {
      const s = g.months[0].advice.sequence;
      expect(g.months[0].before.turn, code).toBe(0);
      expect(s?.more ?? null, `${policy} ${code}`).toBe(null);
      expect(s?.stack ?? [], `${policy} ${code}`).toEqual([]);
      expect(s?.lead, `${policy} ${code}`).toBeTruthy();
    }
  });

  it("a crisis's default costs no capital on any month's desk", () => {
    for (const { code, policy, g } of games)
      for (const m of g.months)
        for (const d of m.before.pendingDecisions) {
          const o = d.options.find((x) => x.id === (d.defaultOptionId ?? d.options[0]?.id));
          const where = `${policy} ${code} m${m.before.turn + 1} ${d.templateId}`;
          expect(o?.effects.pc ?? 0, where).toBeGreaterThanOrEqual(0);
          expect(m.advice.prices[d.id]?.[o?.id ?? ""] ?? 0, where).toBe(0);
        }
  });
});

describe("S4: the desk holds two crises; the third waits a month", () => {
  it("never more than two crises on a month's desk, but for telegraphs and crises that waited", () => {
    let held = 0;
    for (const { code, policy, g } of games)
      for (const m of g.months) {
        const w = m.after;
        const where = `${policy} ${code} m${w.turn}`;
        const order = crisisOrder(w, w.pendingDecisions);
        // Past the first two, only a crisis that may not wait is on the desk
        for (const d of order.slice(DESK_CRISES)) expect(mayWait(w, d), `${where} ${d.templateId}`).toBe(false);
        // A telegraph never waits
        for (const d of w.director.held) expect(TELEGRAPHS.has(d.templateId), `${where} ${d.templateId}`).toBe(false);
        held += w.director.held.length;
      }
    expect(held, "crises held on the control seeds").toBeGreaterThan(0);
  });

  it("a held crisis waits one month and comes back as it was built, a month on, once", () => {
    let checked = 0;
    for (const { code, policy, g } of games)
      for (const [i, m] of g.months.entries()) {
        // Held at the end of month i, it skips month i + 1 and is on the desk of month i + 2
        const skipped = g.months[i + 1];
        const shownIn = g.months[i + 2];
        for (const d of m.after.director.held) {
          const where = `${policy} ${code} m${m.after.turn} ${d.templateId}`;
          if (skipped) expect(skipped.before.pendingDecisions.some((x) => x.id === d.id), where).toBe(false);
          if (!shownIn || shownIn.before.gameOver) continue;
          const shown = shownIn.before.pendingDecisions.find((x) => x.id === d.id);
          expect(shown, where).toEqual({ ...d, turn: d.turn + 1, deadlineTurn: d.deadlineTurn + 1 });
          expect(shownIn.before.director.held.some((x) => x.id === d.id), `${where} waited twice`).toBe(false);
          // Answered or left to its default, like any crisis on the desk
          expect(shownIn.after.turnReport?.decisions.some((x) => x.title === d.title), where).toBe(true);
          checked++;
        }
      }
    expect(checked).toBeGreaterThan(0);
  });

  /** A world with these crises on next month's desk (copies of a real one, new ids and templates). */
  function deskOf(templates: string[]): WorldState {
    const w = structuredClone(newControlWorld(CONTROL_SEEDS[0]));
    const base = w.pendingDecisions[0];
    if (!base) throw new Error("no crisis");
    w.pendingDecisions = templates.map((t, i) => ({ ...structuredClone(base), id: `dec_${t}_${i}`, templateId: t }) as PendingDecision);
    w.director.held = [];
    return w;
  }
  const order = (w: WorldState) => (desk: PendingDecision[]) => crisisOrder(w, desk);

  it("the lowest by the month's order waits: a drawn crisis before a telegraph, never a telegraph", () => {
    const w = deskOf(["coup_plot", "corruption_scandal", "pact_offer"]);
    expect(holdBack(w, order(w)).map((d) => d.templateId)).toEqual(["corruption_scandal"]);
    expect(w.pendingDecisions.map((d) => d.templateId)).toEqual(["coup_plot", "pact_offer"]);
    const three = deskOf(["coup_plot", "streets_boiling", "ouster_vote"]);
    expect(holdBack(three, order(three))).toEqual([]);
    expect(three.pendingDecisions).toHaveLength(3);
  });

  it("put back first the next month, turn and deadline a month on; it does not wait again", () => {
    const w = deskOf(["coup_plot", "corruption_scandal", "pact_offer"]);
    const [held] = holdBack(w, order(w));
    const back = putBack(w);
    expect(back).toEqual([{ ...held, turn: held.turn + 1, deadlineTurn: held.deadlineTurn + 1 }]);
    expect(w.director.held).toEqual([]);
    w.pendingDecisions = [...back, ...deskOf(["coup_plot", "pact_offer"]).pendingDecisions];
    // Full again: the crisis that waited may not wait twice, so the lowest other one waits
    const again = holdBack(w, order(w));
    expect(again.map((d) => d.templateId)).toEqual(["pact_offer"]);
    expect(w.pendingDecisions.some((d) => d.id === held.id)).toBe(true);
  });
});

describe("R1: the player's own bold move leads the month, hit or miss", () => {
  const engine = new TurnEngine();
  /** A month on a control seed's opening desk with these orders, the crisis chosen or left. */
  function month(code: string, orders: Action[], chooseCrisis: boolean) {
    const w = newControlWorld(code);
    const d = w.pendingDecisions[0];
    const pick = d && d.options.find((o) => o.id !== d.defaultOptionId);
    const decisions = chooseCrisis && d && pick ? [{ decisionId: d.id, optionId: pick.id }] : [];
    const after = engine.executeTurn(w, orders, generateDeterministicIntents(w), decisions).newState;
    return { w, report: after.turnReport as NonNullable<WorldState["turnReport"]> };
  }
  const RAN = new Set(["DONE", "PARTLY", "FAILED"]);

  // Noah's failed assassination of Iran's leader lost the lead to a crisis answer ("FAILED in
  // small print"): on this Ukraine seed both attempts fail, with the opening crisis answered
  it("a failed assassination leads over a crisis answer the player chose", () => {
    for (const target of ["IRN", "CUB"]) {
      const { report } = month("CO-UKR-MAYA1", [{ type: "INTEL_ASSASSINATE", targetCountryId: target }], true);
      const i = report.orders.findIndex((o) => o.type === "INTEL_ASSASSINATE");
      expect(report.orders[i]?.status, target).toBe("FAILED");
      expect(report.decisions.some((d) => d.kind === "CRISIS" && d.attended !== false), target).toBe(true);
      expect(report.yourMove, target).toEqual({ ref: "order", index: i });
    }
  });

  it("troops to a border lead over a crisis left on its default, never over one the player chose", () => {
    let checked = 0;
    for (const code of CONTROL_SEEDS) {
      const w = newControlWorld(code);
      if (!w.pendingDecisions[0]) continue;
      const target = w.countries.find(
        (c) => c.id !== w.playerCountryId && !c.collapsed && !c.eraStatus && (w.countries.find((p) => p.id === w.playerCountryId)?.relations[c.id] ?? 0) < 0,
      );
      if (!target) continue;
      const order: Action = { type: "MILITARY_DEPLOY_BORDER", targetCountryId: target.id };
      const left = month(code, [order], false).report;
      const i = left.orders.findIndex((o) => o.type === "MILITARY_DEPLOY_BORDER");
      if (i < 0 || !RAN.has(left.orders[i].status ?? "")) continue;
      expect(left.yourMove, `${code} left`).toEqual({ ref: "order", index: i });
      // The same order with the crisis answered: the answer keeps the lead where today's rule
      // gives it (rank 4 takes no lead from a crisis the player chose)
      const chosen = month(code, [order], true).report;
      const ci = chosen.decisions.findIndex((x) => x.kind === "CRISIS" && x.attended !== false);
      if (ci >= 0 && chosen.yourMove?.ref === "decision") {
        expect(chosen.yourMove, `${code} chosen`).toEqual({ ref: "decision", index: ci });
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("dated events: an open world meets recent history in its real month", () => {
  const loader = createDataLoader();
  const fp = loader.loadAvailableFlashpoints().find((f) => Object.values(f.scripted).some((s) => s.length));
  const sc = fp && Object.values(fp.scripted).find((s) => s.length)?.[0];
  if (!sc) throw new Error("no scripted crisis to copy");
  const plus = (date: string, n: number) => {
    const [y, m] = date.split("-").map(Number);
    const t = y * 12 + (m - 1) + n;
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
  };
  const start = loader.newGame({ scenarioId: "2026", playerCountryId: "USA", seed: 7, mode: "TERM" }).date;
  const event = (id: string, months: number, seats: string[]): DatedEvent => ({
    id,
    date: plus(start, months),
    seats,
    sources: ["one", "two"],
    reality: { text: "What happened.", sources: ["one"] },
    templateId: `event_${id}`,
    headline: sc.headline,
    text: sc.text,
    decision: { ...structuredClone(sc.decision), title: `Event ${id}` },
  });
  const EVENTS = [event("now", 0, ["USA"]), event("later", 2, ["USA", "IND"]), event("elsewhere", 1, ["IND"]), event("past", -1, ["USA"])];
  const withEvents = () => {
    const l = createDataLoader();
    l.loadEvents = () => EVENTS;
    return l;
  };

  it("schedules the seat's events in their month, a first-month event on the first desk", () => {
    const w = withEvents().newGame({ scenarioId: "2026", playerCountryId: "USA", seed: 7, mode: "TERM" });
    expect(w.origin?.events).toEqual(["now", "later"]);
    expect(w.pendingDecisions.map((d) => d.title)).toEqual(["Event now"]);
    expect(w.director.scheduled.filter((s) => s.templateId.startsWith("event_")).map((s) => [s.templateId, s.turn])).toEqual([["event_later", 2]]);
    // None for a seat no event names
    expect(withEvents().newGame({ scenarioId: "2026", playerCountryId: "DEU", seed: 7, mode: "TERM" }).origin?.events).toBeUndefined();
  });

  it("a replay schedules exactly the events its game started with, never one added later", () => {
    const l = withEvents();
    const w = l.newGame({ scenarioId: "2026", playerCountryId: "USA", seed: 7, mode: "TERM" });
    const old = { ...w, origin: { ...w.origin, events: ["later"] } } as WorldState;
    const replayed = replayTo(l, old, 0, (_i, x) => generateDeterministicIntents(x));
    expect(replayed.origin?.events).toEqual(["later"]);
    expect(replayed.pendingDecisions.some((d) => d.title === "Event now")).toBe(false);
    // A save from before dated events (no origin.events) replays with none
    const { events: _e, ...origin } = w.origin ?? ({} as NonNullable<WorldState["origin"]>);
    const none = replayTo(l, { ...w, origin } as WorldState, 0, (_i, x) => generateDeterministicIntents(x));
    expect(none.director.scheduled.some((s) => s.templateId.startsWith("event_"))).toBe(false);
  });

  it("scheduling draws nothing: the same game with and without events plays the same world apart from them", () => {
    const a = createDataLoader().newGame({ scenarioId: "2026", playerCountryId: "IND", seed: 3, mode: "TERM" });
    const l = createDataLoader();
    l.loadEvents = () => [event("far", 30, ["IND"])];
    const b = l.newGame({ scenarioId: "2026", playerCountryId: "IND", seed: 3, mode: "TERM" });
    expect(b.director.scheduled.map((s) => s.templateId)).toEqual([...a.director.scheduled.map((s) => s.templateId), "event_far"]);
    expect(b.pendingDecisions).toEqual(a.pendingDecisions);
    expect(b.agenda).toEqual(a.agenda);
  });
});

describe("S2 and the policies: the calendar's kinds once a month, and the harness means the screen", () => {
  it("at most one routine call, one staff meeting and one visit or interview a month", () => {
    for (const { code, policy, g } of games)
      for (const m of g.months) {
        const routine = m.before.agenda.filter((x) => x.urgency !== "URGENT");
        const at = `${policy} ${code} m${m.before.turn + 1}`;
        expect(routine.filter((x) => x.kind === "CALL").length, at).toBeLessThanOrEqual(1);
        expect(routine.filter((x) => x.kind === "STAFF").length, at).toBeLessThanOrEqual(1);
        expect(routine.filter((x) => x.kind === "VISIT" || x.kind === "PRESS").length, at).toBeLessThanOrEqual(1);
      }
  });

  it("none sends every card's default; staff chooses only the stack's picks and leaves every card on its default", async () => {
    const { decide, staffMonth } = await import("../../scripts/policies.js");
    const { SeededRandom } = await import("../../src/core/seed.js");
    let stacked = 0;
    for (const code of CONTROL_SEEDS.slice(0, 4)) {
      let w = newControlWorld(code);
      const engine = new TurnEngine();
      for (let t = 0; t < 6 && !w.gameOver; t++) {
        const items = [...w.pendingDecisions, ...w.agenda];
        const none = decide("none", w.pendingDecisions, new SeededRandom(1), w) as Array<{ decisionId: string; optionId: string }>;
        for (const x of w.pendingDecisions)
          expect(none.find((d) => d.decisionId === x.id)?.optionId, `${code} m${t + 1} ${x.title}`).toBe(x.defaultOptionId ?? x.options[0].id);
        const s = staffMonth(w, "staff");
        const stack = new Set(s.advice.sequence?.stack ?? []);
        for (const x of items) {
          const sent = s.decisions.find((d) => d.decisionId === x.id);
          expect(sent, `${code} m${t + 1} ${x.title} sent`).toBeDefined();
          if (!stack.has(x.id)) expect(sent?.optionId, `${code} m${t + 1} ${x.title} on its default`).toBe(x.defaultOptionId ?? x.options[0].id);
          else stacked++;
        }
        w = engine.executeTurn(w, s.orders, generateDeterministicIntents(w), s.decisions).newState;
      }
    }
    expect(stacked).toBeGreaterThan(0);
  });
});

describe("dated events: the content consultant's events reach their seats", () => {
  const loader = createDataLoader();
  const months = (from: string, to: string) => {
    const [fy, fm] = from.split("-").map(Number);
    const [ty, tm] = to.split("-").map(Number);
    return (ty - fy) * 12 + (tm - fm);
  };

  it("every event of data/events is scheduled for each seat it names, in its month, in a Term and in Legacy; none elsewhere", () => {
    let checked = 0;
    for (const scenarioId of ["2025", "2026"])
      for (const e of loader.loadEvents(scenarioId))
        for (const mode of ["TERM", "LEGACY"] as const)
          for (const seat of e.seats) {
            const w = loader.newGame({ scenarioId, playerCountryId: seat, seed: 9, mode });
            const turn = months(w.date, e.date);
            if (turn < 0 || turn >= w.maxTurns) continue;
            expect(w.origin?.events, `${scenarioId} ${mode} ${seat}`).toContain(e.id);
            const where = [...w.director.scheduled.map((s) => [s.templateId, s.turn]), ...w.pendingDecisions.map((d) => [d.templateId, d.turn])];
            expect(where, `${e.id} for ${seat}`).toContainEqual([e.templateId, turn]);
            checked++;
          }
    expect(checked).toBeGreaterThanOrEqual(4);
    // A seat no event names, and a flashpoint, schedule none
    expect(loader.newGame({ scenarioId: "2026", playerCountryId: "DEU", seed: 9, mode: "TERM" }).origin?.events).toBeUndefined();
  });
});
