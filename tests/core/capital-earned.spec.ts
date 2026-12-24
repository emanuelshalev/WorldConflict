import { describe, expect, it } from "vitest";
import { earnedCapital, earningGoals, GOAL_PAY, goalsWon, PC_CAP } from "../../src/core/costs.js";
import { evaluateCondition, objectiveStatus, type ConditionStatus } from "../../src/core/objectives.js";
import type { ObjectiveCondition, WorldState } from "../../src/core/types.js";
import { CONTROL_SEEDS, newControlWorld, playControl } from "../fixtures/control.js";

/**
 * Capital earned by results (the month's rules C2, with the balance ruling's two month-ends): a
 * goal won in one month (unmet at its start, met at its end) pays +1 if still met at the end of
 * each of the next two, once per goal, primary goals (bonus goals where the mission has none), the
 * score goal aside unless it is the only one, with next month's income and under the cap; the
 * report's capital block says where it went.
 */
const cond = (label: string): ObjectiveCondition => ({ kind: "STAT_MIN", stat: "approval", min: 50, label });
const st = (met: boolean, label = "g"): ConditionStatus => ({ label, met, failed: false, bonus: false });

function withGoals(primary: number, bonus: number): WorldState {
  const w = structuredClone(newControlWorld(CONTROL_SEEDS[0]));
  w.objective = {
    title: "t",
    briefing: "",
    par: 100,
    debrief: "",
    primary: Array.from({ length: primary }, (_, i) => cond(`p${i}`)),
    bonus: Array.from({ length: bonus }, (_, i) => cond(`b${i}`)),
  };
  w.director.goalsPaid = [];
  return w;
}

describe("which goals earn", () => {
  it("primary goals earn; bonus goals only where the mission has no primary goal", () => {
    expect(earningGoals(withGoals(2, 2))).toEqual([0, 1]);
    expect(earningGoals(withGoals(0, 3))).toEqual([0, 1, 2]);
    const noObjective = withGoals(1, 1);
    noObjective.objective = null;
    expect(earningGoals(noObjective)).toEqual([]);
  });

  it("the score goal does not earn while another goal does, and earns where it is the only one", () => {
    const score: ObjectiveCondition = { kind: "SCORE_PAR", label: "score" };
    const mixed = withGoals(2, 1);
    mixed.objective?.primary.splice(1, 1, score);
    expect(earningGoals(mixed)).toEqual([0]);
    const alone = withGoals(0, 0);
    alone.objective?.primary.push(score);
    expect(earningGoals(alone)).toEqual([0]);
    // No primary goal: the bonus goals earn, the score among them aside
    const bonusOnly = withGoals(0, 2);
    bonusOnly.objective?.bonus.splice(0, 1, score);
    expect(earningGoals(bonusOnly)).toEqual([1]);
  });
});

describe("a goal pays once, when still met two month-ends after it was won", () => {
  it("a goal is won when unmet at the month's start and met at its end; met at both is not a win", () => {
    const w = withGoals(2, 1);
    expect(goalsWon(w, [false, true, false], [st(true), st(true), st(true)])).toEqual([0]);
  });

  it("a win pays only if the goal is still met at the next two month-ends", () => {
    const w = withGoals(2, 0);
    w.director.goalsHeld = [0, 1];
    expect(earnedCapital(w, [st(true, "a"), st(false, "b")])).toEqual([{ goal: 0, label: "a", amount: GOAL_PAY }]);
    // Nothing held from the month before last: nothing pays, however many goals are met
    w.director.goalsHeld = [];
    expect(earnedCapital(w, [st(true), st(true)])).toEqual([]);
  });

  it("a goal won, met at the next month-end and lost at the one after pays nothing", () => {
    const w = withGoals(1, 0);
    // Won last month: the first month-end after the win pays nothing yet
    w.director.goalsWon = [0];
    w.director.goalsHeld = [];
    expect(earnedCapital(w, [st(true)])).toEqual([]);
    // Met at that month-end, so it waits in goalsHeld; lost at the next one, it pays nothing
    w.director.goalsWon = [];
    w.director.goalsHeld = [0];
    expect(earnedCapital(w, [st(false)])).toEqual([]);
  });

  it("met, lost and won again: one payment a goal", () => {
    const w = withGoals(1, 0);
    w.director.goalsHeld = [0];
    const first = earnedCapital(w, [st(true)]);
    expect(first).toHaveLength(1);
    w.director.goalsPaid.push(...first.map((e) => e.goal));
    expect(goalsWon(w, [false], [st(true)])).toEqual([]);
    expect(earnedCapital(w, [st(true)])).toEqual([]);
  });

  it("a goal met at the start of the game pays only once lost, won back and held", () => {
    const w = withGoals(1, 0);
    expect(goalsWon(w, [true], [st(true)])).toEqual([]); // still met: no win
    expect(goalsWon(w, [true], [st(false)])).toEqual([]); // lost
    expect(goalsWon(w, [false], [st(true)])).toEqual([0]); // won back, pays if held two months
  });

  it("a bonus goal is never won while the mission has a primary goal", () => {
    const w = withGoals(1, 1);
    expect(goalsWon(w, [true, false], [st(true), st(true)])).toEqual([]);
  });

  it("a numeric goal tests the rounded figure the player sees (49.5 meets 50, 49.49 does not)", () => {
    const w = withGoals(1, 0);
    const me = w.countries.find((c) => c.id === w.playerCountryId);
    if (!me) throw new Error("no player");
    me.approval = 49.5;
    expect(evaluateCondition(w, cond("a"), false).met).toBe(true);
    me.approval = 49.49;
    expect(evaluateCondition(w, cond("a"), false).met).toBe(false);
  });

  it("a goal's figure is the whole number it tests: 69.49 reads 69 and is short of 70", () => {
    const w = withGoals(1, 0);
    const me = w.countries.find((c) => c.id === w.playerCountryId);
    if (!me) throw new Error("no player");
    w.objective?.primary.splice(0, 1, { ...cond("a"), min: 70 });
    me.approval = 69.49;
    expect(objectiveStatus(w)[0]).toMatchObject({ now: 69, need: 70, met: false });
    me.approval = 69.5;
    expect(objectiveStatus(w)[0]).toMatchObject({ now: 70, need: 70, met: true });
  });

  it("each goal that still pays wears pays: unmet, or won and waiting and met; a paid goal does not", () => {
    const w = withGoals(2, 1);
    const me = w.countries.find((c) => c.id === w.playerCountryId);
    if (!me) throw new Error("no player");
    me.approval = 40;
    w.director.goalsPaid = [1];
    expect(objectiveStatus(w).map((s) => !!s.pays)).toEqual([true, false, false]);
    me.approval = 60;
    expect(objectiveStatus(w).map((s) => !!s.pays)).toEqual([false, false, false]);
    w.director.goalsWon = [0];
    expect(objectiveStatus(w).map((s) => !!s.pays)).toEqual([true, false, false]);
    // Won the month before last and still met: it waits in goalsHeld and still wears pays
    w.director.goalsWon = [];
    w.director.goalsHeld = [0];
    expect(objectiveStatus(w).map((s) => !!s.pays)).toEqual([true, false, false]);
  });
});

describe("the month's capital, played (control seeds, 12 months)", () => {
  const games = CONTROL_SEEDS.flatMap((code) =>
    // Guided play is where goals pay on the control seeds (staff and picks rarely hold one two months)
    (["staff", "picks", "guided"] as const).map((policy) => ({ code, policy, g: playControl(code, policy, 12) })),
  );

  it("the report's capital block adds up, and nothing lifts the bank above the cap", () => {
    for (const { code, policy, g } of games)
      for (const m of g.months) {
        const c = m.after.turnReport?.capital;
        expect(c, `${code} ${policy} m${m.before.turn}`).toBeDefined();
        if (!c) continue;
        const earned = c.earned.reduce((n, e) => n + e.amount, 0);
        expect(c.start - c.spent + c.income + earned - c.lost, `${code} ${policy} m${m.before.turn}`).toBe(c.end);
        expect(c.start).toBe(m.before.politicalCapital);
        expect(c.end).toBe(m.after.politicalCapital);
        expect(c.end).toBeLessThanOrEqual(PC_CAP);
        expect(c.lost).toBeGreaterThanOrEqual(0);
      }
  });

  it("every payment is a goal won two months before and met at both month-ends since, paid once a game", () => {
    let payments = 0;
    for (const { code, policy, g } of games) {
      const paid = new Set<number>();
      for (const m of g.months) {
        for (const e of m.after.turnReport?.capital?.earned ?? []) {
          payments++;
          const where = `${code} ${policy} m${m.before.turn} goal ${e.goal}`;
          expect(paid.has(e.goal), where).toBe(false);
          paid.add(e.goal);
          expect(m.before.director.goalsHeld ?? [], where).toContain(e.goal);
          expect(objectiveStatus(m.before)[e.goal]?.met, where).toBe(true);
          expect(objectiveStatus(m.after)[e.goal]?.met, where).toBe(true);
          expect(earningGoals(m.before)).toContain(e.goal);
          expect(m.after.director.goalsPaid).toContain(e.goal);
        }
      }
    }
    // The rule is live on the control seeds, not only in theory
    expect(payments).toBeGreaterThan(0);
  });

  it("a month's wins wait in goalsHeld only while still met at the next month-end and unpaid", () => {
    let held = 0;
    for (const { code, policy, g } of games)
      for (const m of g.months) {
        const status = objectiveStatus(m.after);
        const paid = m.after.director.goalsPaid ?? [];
        const expected = (m.before.director.goalsWon ?? []).filter((i) => status[i]?.met === true && !paid.includes(i));
        expect(m.after.director.goalsHeld ?? [], `${code} ${policy} m${m.before.turn}`).toEqual(expected);
        held += expected.length;
      }
    expect(held).toBeGreaterThan(0);
  });
});
