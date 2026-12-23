import { describe, expect, it } from "vitest";
import { earnedCapital, earningGoals, GOAL_PAY, PC_CAP } from "../../src/core/costs.js";
import { evaluateCondition, objectiveStatus, type ConditionStatus } from "../../src/core/objectives.js";
import type { ObjectiveCondition, WorldState } from "../../src/core/types.js";
import { CONTROL_SEEDS, newControlWorld, playControl } from "../fixtures/control.js";

/**
 * Capital earned by results (the month's rules C2): +1 the first month each goal is met, once per
 * goal, primary goals (bonus goals where the mission has none), with next month's income and under
 * the cap; the report's capital block says where the month's capital went.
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
});

describe("a goal pays once, the first month it turns met", () => {
  it("unmet at the start and met at the end pays GOAL_PAY; met at both does not", () => {
    const w = withGoals(2, 1);
    const earned = earnedCapital(w, [false, true, false], [st(true, "a"), st(true, "b"), st(true, "c")]);
    expect(earned).toEqual([{ goal: 0, label: "a", amount: GOAL_PAY }]);
  });

  it("met, lost and met again: one payment", () => {
    const w = withGoals(1, 0);
    const first = earnedCapital(w, [false], [st(true)]);
    expect(first).toHaveLength(1);
    w.director.goalsPaid.push(...first.map((e) => e.goal));
    expect(earnedCapital(w, [false], [st(true)])).toEqual([]);
  });

  it("a goal met at the start of the game pays only once lost and won back", () => {
    const w = withGoals(1, 0);
    expect(earnedCapital(w, [true], [st(true)])).toEqual([]); // still met: nothing
    expect(earnedCapital(w, [true], [st(false)])).toEqual([]); // lost
    expect(earnedCapital(w, [false], [st(true)])).toHaveLength(1); // won back
  });

  it("a bonus goal pays nothing while the mission has a primary goal", () => {
    const w = withGoals(1, 1);
    expect(earnedCapital(w, [true, false], [st(true), st(true)])).toEqual([]);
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

  it("each goal that still pays wears pays; a paid or met goal does not", () => {
    const w = withGoals(2, 1);
    const me = w.countries.find((c) => c.id === w.playerCountryId);
    if (!me) throw new Error("no player");
    me.approval = 40;
    w.director.goalsPaid = [1];
    expect(objectiveStatus(w).map((s) => !!s.pays)).toEqual([true, false, false]);
    me.approval = 60;
    expect(objectiveStatus(w).map((s) => !!s.pays)).toEqual([false, false, false]);
  });
});

describe("the month's capital, played (control seeds, 12 months)", () => {
  const games = CONTROL_SEEDS.flatMap((code) =>
    (["staff", "picks"] as const).map((policy) => ({ code, policy, g: playControl(code, policy, 12) })),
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

  it("every payment is a goal unmet at the month's start and met at its end, paid once a game", () => {
    let payments = 0;
    for (const { code, policy, g } of games) {
      const paid = new Set<number>();
      for (const m of g.months) {
        for (const e of m.after.turnReport?.capital?.earned ?? []) {
          payments++;
          const where = `${code} ${policy} m${m.before.turn} goal ${e.goal}`;
          expect(paid.has(e.goal), where).toBe(false);
          paid.add(e.goal);
          expect(objectiveStatus(m.before)[e.goal]?.met, where).toBe(false);
          expect(earningGoals(m.before)).toContain(e.goal);
          expect(m.after.director.goalsPaid).toContain(e.goal);
        }
      }
    }
    // The rule is live on the control seeds, not only in theory
    expect(payments).toBeGreaterThan(0);
  });
});
