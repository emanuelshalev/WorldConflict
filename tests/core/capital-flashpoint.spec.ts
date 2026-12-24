import { describe, expect, it } from "vitest";
import { FLASHPOINT_RICH_MONTHS, politicalCapitalIncome } from "../../src/core/costs.js";
import type { WorldState } from "../../src/core/types.js";
import { FLASHPOINT_CONTROL, newControlWorld, playControl } from "../fixtures/control.js";

/**
 * F-05-200 (iteration 5 play pass): with a refill of 3 every month a Flashpoint's bank sat at 5 or
 * 6 of its 6 in most months, so a price of 1 cost nothing real. The refill is 3 for the first six
 * month-ends of a Flashpoint and 2 after, as in a Term. Measured at 36 games on the control seats:
 * months 2 to 12 starting at 5 or 6 fell from 58.7% to 46.4% (Chief's pick), every harness band in.
 */

const player = (w: WorldState) => {
  const me = w.countries.find((c) => c.id === w.playerCountryId);
  if (!me) throw new Error("no player");
  return me;
};

/** Months 2 to 12 of the flashpoint control seeds that start with 5 or 6 capital, under a policy. */
const highMonths = (policy: "guided" | "callpush") => {
  let high = 0;
  let total = 0;
  for (const code of FLASHPOINT_CONTROL)
    for (const m of playControl(code, policy).months) {
      if (m.before.turn < 1) continue;
      total++;
      if (m.before.politicalCapital >= 5) high++;
    }
  return { high, total };
};

describe("F-05-200: capital is a price in a Flashpoint's second half", () => {
  it("the refill is 3 for the first six month-ends of a Flashpoint, then 2; a Term's is 2; Story adds 1", () => {
    const fp = structuredClone(newControlWorld("HC-ARE-NOAH1"));
    expect(FLASHPOINT_RICH_MONTHS).toBe(6);
    const at = (w: WorldState, turn: number) => politicalCapitalIncome({ ...w, turn }, player(w));
    expect([0, 1, 2, 3, 4, 5].map((t) => at(fp, t))).toEqual([3, 3, 3, 3, 3, 3]);
    expect([6, 7, 8, 9, 10, 11].map((t) => at(fp, t))).toEqual([2, 2, 2, 2, 2, 2]);
    const term = structuredClone(newControlWorld("T2026-RUS-DAN01"));
    expect([0, 6, 11].map((t) => at(term, t))).toEqual([2, 2, 2]);
    fp.difficulty = "ANALYST";
    expect([5, 6].map((t) => at(fp, t))).toEqual([4, 3]);
  });

  it("guided play and the mission card habit start few months at 5 or 6 capital on the flashpoint control seeds", () => {
    // With 3 every month: guided 34 of 77, the mission card 33 of 77; with this refill 24 and 20
    const guided = highMonths("guided");
    expect(guided.total).toBe(77);
    expect(guided.high, "guided").toBeLessThanOrEqual(27);
    expect(highMonths("callpush").high, "always the mission card").toBeLessThanOrEqual(23);
  }, 120_000);
});
