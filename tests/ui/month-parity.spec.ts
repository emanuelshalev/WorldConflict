import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// The UI store reads window.location at import; the month's desk is saved to localStorage
vi.hoisted(() => {
  (globalThis as unknown as { window: unknown }).window ??= { location: { search: "" }, innerWidth: 1440 };
});
import { CONTROL_SEEDS, playControl } from "../fixtures/control";
import { capitalAfter, staffMonth, withDefaults } from "../../scripts/policies";
import type { WorldState } from "../../src/core/types";
import { capitalLeft, turnDecisions, useGameStore, type GameState } from "../../ui/src/store/gameStore";
import { PASSED_TEXT, approveAll, crisisChoices, crisisSelection, defaultAnswer, leaveAnswer, mayPass, passKey, pendingApprovals } from "../../ui/src/lib/month";
import { agendaItems, chooseAnswer, chooseSmall, currentItem, executeMeaning, executeNow, letPass, monthSteps, neighbours, openItem, setAside, skipItem, undoSetAside } from "../../ui/src/lib/agenda";

/**
 * The screen means what the harness measured (D-130, the month's rules D3, design review 2.1 item
 * 6): a month the player leaves untouched sends what the harness's `none` play sends (every card's
 * default, scripts/policies.ts withDefaults), and Choose all recommended sends what its `staff`
 * play sends (the stack's picks only, staffMonth). And the screen's month walks the engine's
 * sequence (D-129): the steps are advice.sequence's lead, move and more, in its order; Next from
 * the last step is Check and execute; the stack is the sequence's stack. Over the control seeds
 * (Term and Flashpoint) and Legacy seats, months 1 to 8.
 */

const SEEDS = [...CONTROL_SEEDS.slice(0, 5), "T2026-RUS-DAN01", "L2026-IND-RAVI1", "L1990-USA-MARC2"];
const months = SEEDS.flatMap((code) => playControl(code, "staff", 8).months.map((m) => ({ code, m })));

type Sent = { decisionId: string; optionId: string; left?: boolean };
const sorted = (xs: Sent[]) => [...xs].sort((a, b) => a.decisionId.localeCompare(b.decisionId));

/**
 * What Execute sends (gameStore turnDecisions: each answer, `left` on a card the player did not
 * choose), as the engine reads it: a meeting not sent goes to its deputy, left (turn.ts resolveDecisions).
 */
function sent(world: WorldState, choices: Record<string, string>): Sent[] {
  const out: Sent[] = turnDecisions({ ...useGameStore.getState(), decisionChoices: choices });
  for (const m of world.agenda ?? []) if (!(m.id in choices) && m.defaultOptionId) out.push({ decisionId: m.id, optionId: m.defaultOptionId, left: true });
  return sorted(out);
}

/** The screen's state at the start of a month, as setupMonth opens it (the stack's staff orders proposed). */
function open(m: (typeof months)[number]["m"]): GameState {
  const w = m.before;
  const stack = new Set(m.advice.sequence?.stack ?? []);
  const proposals = m.advice.staffOrders
    .filter((o) => stack.has(o.label))
    .map((o) => ({ ...o.action, origin: "staff" as const, why: `${o.who}: ${o.why}`, proposed: true }));
  useGameStore.setState({
    worldState: w as never,
    pendingDecisions: w.pendingDecisions as never,
    advice: m.advice as never,
    decisionChoices: {},
    reviewed: {},
    skipped: {},
    chiefCalls: false,
    deskShown: false,
    deskView: "focus",
    deskMode: "desk",
    agendaKey: null,
    review: false,
    pendingActions: proposals as never,
    missionImpact: {},
    orderImpact: {},
    objectiveStatus: [],
  } as Partial<GameState>);
  const s = useGameStore.getState();
  useGameStore.setState({ decisionChoices: crisisChoices(s, {}, {}) });
  return useGameStore.getState();
}

let saved: unknown;
beforeAll(() => {
  saved = (globalThis as { localStorage?: unknown }).localStorage;
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {}, key: () => null, length: 0 };
});
afterAll(() => {
  (globalThis as { localStorage?: unknown }).localStorage = saved;
});

describe("D-130: the screen sends what the harness plays", () => {
  it("an untouched month sends every card's default, the harness's none play (withDefaults)", () => {
    let crises = 0;
    for (const { code, m } of months) {
      const s = open(m);
      const where = `${code} m${m.before.turn + 1}`;
      expect(sent(m.before, s.decisionChoices), where).toEqual(sorted(withDefaults(m.before, [])));
      crises += m.before.pendingDecisions.length;
    }
    expect(crises).toBeGreaterThan(20);
  });

  it("'If you leave it' marks each crisis's default, and the band counts only what the engine will charge", () => {
    for (const { code, m } of months) {
      const s = open(m);
      const where = `${code} m${m.before.turn + 1}`;
      for (const d of s.pendingDecisions) expect(leaveAnswer(s, d).id, `${where} ${d.title}`).toBe(defaultAnswer(d).id);
      expect(capitalLeft(s), where).toBe(Math.max(0, capitalAfter(m.before, m.advice.prices, withDefaults(m.before, []), [])));
    }
  });

  it("Choose all recommended sends the harness's staff play (staffMonth): the stack's picks only", () => {
    let stacked = 0;
    for (const { code, m } of months) {
      open(m);
      const where = `${code} m${m.before.turn + 1}`;
      const staff = staffMonth(m.before, "staff");
      // The orders it approves are the stack's staff orders, each by its label
      const s0 = useGameStore.getState();
      const orders = pendingApprovals().orders.map((i) => s0.pendingActions[i].label).sort();
      const stack = new Set(m.advice.sequence?.stack ?? []);
      expect(orders, `${where} orders`).toEqual(m.advice.staffOrders.filter((o) => stack.has(o.label)).map((o) => o.label).sort());
      approveAll();
      expect(sent(m.before, useGameStore.getState().decisionChoices), where).toEqual(sorted(staff.decisions));
      stacked += m.advice.sequence?.stack.length ?? 0;
    }
    expect(stacked).toBeGreaterThan(10);
  });

  it("month 1 has no stack: Choose all recommended has nothing to choose", () => {
    for (const { code, m } of months.filter((x) => x.m.before.turn === 0)) {
      const s = open(m);
      expect(s.pendingActions, code).toEqual([]);
      const p = pendingApprovals();
      expect(p.crises.length + p.orders.length + p.meetings.length + p.deputies.length, code).toBe(0);
    }
  });
});

describe("D-129: the month walks the engine's sequence", () => {
  it("the steps are the sequence's lead, move and more in its order; the stack is its stack", () => {
    let more = 0;
    for (const { code, m } of months) {
      const s = open(m);
      const seq = m.advice.sequence;
      const where = `${code} m${m.before.turn + 1}`;
      expect(seq, where).toBeDefined();
      if (!seq) continue;
      const { steps, rest } = monthSteps(agendaItems(s), s);
      const idOf = (x: (typeof steps)[number]["item"]) => (x.kind === "move" ? "mission-move" : (x.decision?.id ?? x.meeting?.id));
      expect(steps.map((x) => idOf(x.item)), where).toEqual([seq.lead, seq.move, seq.more].filter(Boolean));
      expect(steps.map((x) => x.n), where).toEqual(steps.map((_, i) => i + 1));
      if (seq.more) more++;
      // Every thing of the stack is one of the sequence's stack, and the sequence's crises and meetings are all reachable
      const stack = new Set(seq.stack);
      for (const x of rest) {
        const ids = x.decision ? [x.decision.id] : x.meeting ? [x.meeting.id] : x.meetings ? x.meetings.map((y) => y.id) : (x.orders ?? []).map((i) => s.pendingActions[i].label);
        expect(ids.some((id) => stack.has(id)), `${where} ${x.key}`).toBe(true);
      }
      if (m.before.turn === 0) expect(rest, where).toEqual([]);
    }
    expect(more).toBeGreaterThan(0);
  });

  it("Next walks the steps only; from the last step it is Check and execute", () => {
    for (const { code, m } of months) {
      const s = open(m);
      const items = agendaItems(s);
      const { steps, rest } = monthSteps(items, s);
      if (!steps.length) continue;
      const where = `${code} m${m.before.turn + 1}`;
      let cur = steps[0].item;
      const walked = [cur.key];
      for (let i = 0; i < 5; i++) {
        const { next } = neighbours(items, cur, s);
        if (!next) break;
        walked.push(next.key);
        cur = next;
      }
      expect(walked, where).toEqual(steps.map((x) => x.item.key));
      expect(neighbours(items, steps[steps.length - 1].item, s).next, where).toBeUndefined();
      for (const x of rest) expect(neighbours(items, x, s).next, `${where} ${x.key} opens no stack thing by Next`).toBeUndefined();
    }
  });
});

describe("a pick only selects: the scene changes only on Next", () => {
  it("an answer, Skip or the small meetings' pick on any step leaves the step and the review where they are, also on the scene a month opens on; Next from there is the following step, from the last the review", () => {
    let picks = 0;
    for (const { code, m } of months) {
      const s = open(m);
      const { steps } = monthSteps(agendaItems(s), s);
      for (const [i, st] of steps.entries()) {
        const where = `${code} m${m.before.turn + 1} step ${i + 1} ${st.item.key}`;
        for (const pick of [
          (x: (typeof steps)[number]["item"]) => (x.decision ?? x.meeting ? chooseAnswer(x, (x.decision ?? x.meeting)!.options[0].id) : undefined),
          (x: (typeof steps)[number]["item"]) => (x.kind === "meetings" ? chooseSmall(x) : undefined),
          (x: (typeof steps)[number]["item"]) => (x.kind !== "own" ? skipItem(x) : undefined),
        ]) {
          open(m);
          // The month opens with no scene chosen (the first step still to do is on screen): the first step is picked there
          if (i > 0) openItem(st.item.key);
          expect(currentItem(agendaItems(), useGameStore.getState().agendaKey)?.key, where).toBe(st.item.key);
          const item = agendaItems().find((x) => x.key === st.item.key);
          if (!item) continue;
          const before = useGameStore.getState();
          pick(item);
          const after = useGameStore.getState();
          if (after.decisionChoices === before.decisionChoices && after.skipped === before.skipped) continue;
          picks++;
          expect(currentItem(agendaItems(after), after.agendaKey)?.key, `${where}: the scene stays`).toBe(st.item.key);
          expect(after.review, `${where}: no review by a pick`).toBe(false);
          // Next: one step on, or Check and execute from the last
          const { next } = neighbours(agendaItems(after), item, after);
          expect(next?.key, where).toBe(steps[i + 1]?.item.key);
        }
      }
    }
    expect(picks).toBeGreaterThan(40);
  });
});

describe("a crisis let pass is sent with no answer, and every surface says so", () => {
  it("Let it pass sends no answer for it, the rest as the none play; it reads 'Let pass: no answer, no effect' everywhere it is named, never Skipped nor an answer; Undo brings back its default", () => {
    let passed = 0;
    for (const { code, m } of months) {
      for (const d of m.before.pendingDecisions) {
        if (!mayPass(m.before, d as never)) continue;
        open(m);
        const where = `${code} m${m.before.turn + 1} ${d.id}`;
        const item = agendaItems().find((x) => x.key === `crisis:${d.id}`);
        expect(item, where).toBeDefined();
        if (!item) continue;
        letPass(item);
        const s = useGameStore.getState();
        // Sent: no answer for it (the engine lets it pass before its deadline month), every other card on its default
        expect(sent(m.before, s.decisionChoices), where).toEqual(sorted(withDefaults(m.before, []).filter((x) => x.decisionId !== d.id)));
        const it = agendaItems(s).find((x) => x.key === item.key);
        expect(it?.passed, where).toBe(true);
        if (!it) continue;
        // Every surface that names its state: the agenda's state, the Skip card's status, the slip, the Plan's list, Execute, the badge, If you execute now
        const a = setAside(it, s);
        const texts = [it.stateText, `${a.lead} ${a.status}`, a.ans, `${a.word}: press to undo`, `${a.word}: ${it.title}`, executeMeaning(it, s), crisisSelection(d as never, s.decisionChoices, s.reviewed).text];
        expect(it.stateText, where).toBe(PASSED_TEXT);
        expect(`${a.lead} ${a.status}`, where).toBe(`${PASSED_TEXT}.`);
        expect(`${a.word}: press to undo`, where).toBe("Let pass: press to undo");
        for (const t of texts) expect(t, `${where}: "${t}"`).not.toMatch(/Skipped|Execute sends|default|If you leave it/i);
        const now = executeNow(s);
        expect(now, where).toContain(`${d.title} passes with no answer and no effect.`);
        expect(now.some((l) => l.startsWith(`${d.title} gets its default`)), where).toBe(false);
        // Undo: back on what leaving it sends, to do again
        undoSetAside(it);
        const u = useGameStore.getState();
        expect(u.skipped[passKey(d.id)], where).toBeUndefined();
        expect(u.decisionChoices[d.id], where).toBe(leaveAnswer(u, d as never).id);
        expect(agendaItems(u).find((x) => x.key === item.key)?.state, where).toBe("todo");
        passed++;
      }
    }
    expect(passed).toBeGreaterThan(5);
  });
});
