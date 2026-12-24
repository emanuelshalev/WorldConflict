import { describe, expect, it } from "vitest";
import { createDataLoader } from "../../src/core/data-loader.js";
import { playControl, playerRel } from "../fixtures/control.js";

/**
 * F-05-105 (balance ruling 1.1 and 2.1): a crisis default is what happens when the desk is left
 * alone, the status quo, never a concession the player did not choose. Every default is sent
 * now, so a default that gave ground made doing nothing a winning line: Scarborough Line as China
 * defaulted the turn-0 dredgers crisis to "pause" (+8 with Manila) and won 89% doing nothing.
 * The sweep is the bands spec's none band on every seat (tests/balance/bands.spec.ts, 36 games).
 */

const SCARBOROUGH_CHINA = ["SL-CHN-SAM01", "SL-CHN-ANNA1", "SL-CHN-RAVI1", "SL-CHN-LEO01"];
const RELATION_GOAL = -62;

describe("F-05-105: a crisis left alone keeps the status quo; doing nothing does not win Scarborough as China", () => {
  it("the dredgers crisis left alone means the dredgers keep working: its default gives Manila nothing", () => {
    const fp = createDataLoader()
      .loadAvailableFlashpoints()
      .find((f) => f.id === "scarborough-line");
    type Crisis = { defaultOptionId?: string; options?: Array<{ id: string; effects?: Record<string, number> }> };
    const found: Crisis[] = [];
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") {
        const o = v as Record<string, unknown>;
        if (o.templateId === "cn_scarborough_dredgers") found.push(o.decision as Crisis);
        Object.values(o).forEach(walk);
      }
    };
    walk(fp);
    expect(found).toHaveLength(1);
    const dredgers = found[0];
    expect(dredgers.defaultOptionId).toBe("survey");
    const def = dredgers.options?.find((o) => o.id === dredgers.defaultOptionId);
    expect(def, "the default is one of the crisis's answers").toBeDefined();
    expect(def?.effects?.["relations:PHL"] ?? 0).toBeLessThanOrEqual(0);
  });

  it("doing nothing, or Accept all alone, ends below Manila's line and loses on four seeds", () => {
    for (const code of SCARBOROUGH_CHINA)
      for (const policy of ["none", "staff"] as const) {
        const g = playControl(code, policy, 12);
        const where = `${code} ${policy}`;
        expect(g.final.gameOver, where).toBeTruthy();
        expect(g.final.outcome?.victory, where).toBe(false);
        if (policy === "none") expect(playerRel(g.final, "PHL"), where).toBeLessThan(RELATION_GOAL);
      }
  }, 120_000);
});
