import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { answerCost } from "../../src/core/advisors.js";
import { CRISIS_TEMPLATE_IDS, raiseCrisis } from "../../src/core/crises.js";
import { itemPrices } from "../../src/core/missionImpact.js";
import { SeededRandom } from "../../src/core/seed.js";
import { TurnEngine } from "../../src/core/turn.js";
import type { PendingDecision, WorldState } from "../../src/core/types.js";
import { CONTROL_SEEDS, newControlWorld } from "../fixtures/control.js";

/**
 * The month's rules (iteration 5), content: every card's default (what leaving it does) costs
 * no political capital, chosen or left (D2), so no card ever offers only answers beyond the bank
 * (advisors.ts affordablePool's fallback is a guard here, not a hope).
 */
const ROOT = join(__dirname, "../..");
const defaultOf = (d: Pick<PendingDecision, "options" | "defaultOptionId">) =>
  d.options.find((o) => o.id === (d.defaultOptionId ?? d.options[0]?.id));

/** Every crisis template raised on every control seed's opening world (those that build). */
function raisedEverywhere(): Array<{ code: string; world: WorldState; d: PendingDecision }> {
  const out: Array<{ code: string; world: WorldState; d: PendingDecision }> = [];
  for (const code of CONTROL_SEEDS)
    for (const id of CRISIS_TEMPLATE_IDS) {
      const world = structuredClone(newControlWorld(code));
      world.pendingDecisions = [];
      const d = raiseCrisis(world, id, new SeededRandom(5))?.decision;
      if (d) out.push({ code, world, d });
    }
  return out;
}

describe("every default is free, chosen or left (the month's rules D2)", () => {
  const raised = raisedEverywhere();

  it("raises most templates on the control seeds (the check is not empty)", () => {
    expect(new Set(raised.map((r) => r.d.templateId)).size).toBeGreaterThan(30);
  });

  it("a generated crisis's default costs no capital and carries no mission price", () => {
    const priced = raised.flatMap(({ code, world, d }) => {
      const def = defaultOf(d);
      if (!def) return [`${code} ${d.templateId}: no default`];
      const cost = answerCost(def, itemPrices(world, d));
      return cost > 0 ? [`${code} ${d.templateId}: ${def.id} costs ${cost}`] : [];
    });
    expect(priced).toEqual([]);
  });

  it("no generated crisis offers only answers beyond an empty bank", () => {
    const allBlocked = raised.filter(
      ({ world, d }) => !d.options.some((o) => answerCost(o, itemPrices(world, d)) === 0),
    );
    expect(allBlocked.map((r) => `${r.code} ${r.d.templateId}`)).toEqual([]);
  });

  it("the four crises that charged capital on their default now price it elsewhere", () => {
    const want: Record<string, { option: string; effects: Record<string, number> }> = {
      ouster_vote: { option: "whip", effects: { coupShield: 5, legitimacy: -3, approval: -2 } },
      coup_plot: { option: "buyoff", effects: { gdp: -0.6, coupShield: 4 } },
      foreign_interference: { option: "sweep", effects: { intel: 20, stability: 2, approval: -1 } },
    };
    for (const [templateId, { option, effects }] of Object.entries(want)) {
      const hit = raised.find((r) => r.d.templateId === templateId);
      expect(hit, templateId).toBeDefined();
      const def = hit && defaultOf(hit.d);
      expect(def?.id, templateId).toBe(option);
      expect(def?.effects, templateId).toEqual(effects);
    }
    const nuke = raised.find((r) => r.d.templateId === "nuclear_threshold");
    if (nuke) {
      const def = defaultOf(nuke.d);
      expect(def?.id).toBe("diplomacy");
      expect(def?.effects.pc ?? 0).toBe(0);
      expect(def?.effects.approval).toBe(-1);
    }
  });

  it("Execute charges a default what the card shows, Free, whether chosen or left", () => {
    const engine = new TurnEngine();
    for (const templateId of ["ouster_vote", "coup_plot", "foreign_interference", "nuclear_threshold"]) {
      const hit = raised.find((r) => r.d.templateId === templateId);
      if (!hit) continue;
      const def = defaultOf(hit.d);
      expect(def && answerCost(def, itemPrices(hit.world, hit.d)), templateId).toBe(0);
      const run = (choose: boolean) => {
        const w = structuredClone(hit.world);
        w.politicalCapital = 3;
        // Due this month, so leaving it applies the default now
        for (const d of w.pendingDecisions) d.deadlineTurn = w.turn;
        const choices = choose ? [{ decisionId: hit.d.id, optionId: def?.id ?? "" }] : [];
        return engine.executeTurn(w, [], [], choices).newState;
      };
      const chosen = run(true);
      const left = run(false);
      expect(chosen.politicalCapital, templateId).toBe(left.politicalCapital);
    }
  });

  it("every scripted crisis's default in the flashpoints costs no capital", () => {
    const dir = join(ROOT, "data/flashpoints");
    const priced: string[] = [];
    for (const name of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
      const fp = JSON.parse(readFileSync(join(dir, name), "utf8"));
      for (const list of Object.values(fp.scripted ?? {}) as Array<Array<{ templateId: string; decision: PendingDecision }>>)
        for (const s of list) {
          const def = defaultOf(s.decision);
          if (!def || (def.effects?.pc ?? 0) < 0) priced.push(`${name} ${s.templateId}`);
        }
    }
    expect(priced).toEqual([]);
  });

  it("every meeting's free answer is its default and costs nothing", () => {
    for (const code of CONTROL_SEEDS) {
      const world = newControlWorld(code);
      for (const m of world.agenda) {
        const def = defaultOf(m);
        expect(def, `${code} ${m.title}`).toBeDefined();
        expect(def && answerCost(def, itemPrices(world, m)), `${code} ${m.title}`).toBe(0);
      }
    }
  });
});
