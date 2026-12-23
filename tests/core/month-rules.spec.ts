import { describe, expect, it } from "vitest";
import { crisisOrder } from "../../src/core/advisors.js";
import { DESK_CRISES, holdBack, mayWait, putBack, TELEGRAPHS } from "../../src/core/desk.js";
import { TurnEngine } from "../../src/core/turn.js";
import type { Action, PendingDecision, WorldState } from "../../src/core/types.js";
import { generateDeterministicIntents } from "../../src/agents/fallback.js";
import { CONTROL_SEEDS, newControlWorld, playControl } from "../fixtures/control.js";

/**
 * The month's rules (devloop/instances/world-conflict/runs/iter-05/design/month-rules.md),
 * played on the control seeds (Term and Flashpoint modes) with the policies that bracket the
 * month: none (every default) and staff (Choose all recommended), 24 months.
 */
const POLICIES = ["none", "staff"] as const;
const games = POLICIES.flatMap((policy) =>
  CONTROL_SEEDS.map((code) => ({ code, policy, g: playControl(code, policy, 24) })),
);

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
