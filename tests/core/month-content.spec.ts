import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { answerCost } from "../../src/core/advisors.js";
import { CRISIS_TEMPLATE_IDS, raiseCrisis } from "../../src/core/crises.js";
import { createDataLoader } from "../../src/core/data-loader.js";
import { itemPrices } from "../../src/core/missionImpact.js";
import { SeededRandom } from "../../src/core/seed.js";
import { TurnEngine } from "../../src/core/turn.js";
import type { PendingDecision, WorldState } from "../../src/core/types.js";
import { CONTROL_SEEDS, newControlWorld, playControl } from "../fixtures/control.js";

/**
 * The month's rules (iteration 5), content: every card's default (what leaving it does) costs
 * no political capital, chosen or left (D2), so no card ever offers only answers beyond the bank
 * (advisors.ts affordablePool's fallback is a guard here, not a hope).
 */
const ROOT = join(__dirname, "../..");
const defaultOf = (d: Pick<PendingDecision, "options" | "defaultOptionId">) =>
  d.options.find((o) => o.id === (d.defaultOptionId ?? d.options[0]?.id));

/** Every crisis template raised on every control seed's opening world (those that build). */
let raisedCache: Array<{ code: string; world: WorldState; d: PendingDecision }> | null = null;
function raisedEverywhere(): Array<{ code: string; world: WorldState; d: PendingDecision }> {
  if (raisedCache) return raisedCache;
  const out: Array<{ code: string; world: WorldState; d: PendingDecision }> = [];
  raisedCache = out;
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

/**
 * The ask line in code (words.md section 3, design review 2.3): every generated crisis, opening
 * crisis and meeting opens on one plain question, filled the way its title is. The scripted
 * asks in data/flashpoints have the content consultant's own data check.
 */
const OUTCOME_ONLY = new Set(["rescue_outcome", "hostage_talks", "shock_second_wave"]);

function askProblems(where: string, ask: string | undefined): string[] {
  if (!ask) return [`${where}: no ask`];
  const out: string[] = [];
  const words = ask.trim().split(/\s+/).length;
  // 5 to 14 words as written; a filled leader's title and surname may add two
  if (words < 5 || words > 16) out.push(`${where}: ${words} words: ${ask}`);
  if (ask.length > 90) out.push(`${where}: ${ask.length} characters: ${ask}`);
  if (!ask.trim().endsWith("?")) out.push(`${where}: not a question: ${ask}`);
  if (/[\u2013\u2014]/.test(ask)) out.push(`${where}: a dash: ${ask}`);
  if (/\{|\}|undefined|NaN/.test(ask)) out.push(`${where}: unfilled: ${ask}`);
  return out;
}

describe("every card in code opens on its ask (A1)", () => {
  it("a generated crisis carries a filled ask of at most 90 characters, a question", () => {
    const problems = raisedEverywhere()
      .filter(({ d }) => !OUTCOME_ONLY.has(d.templateId))
      .flatMap(({ code, d }) => askProblems(`${code} ${d.templateId}`, d.ask));
    expect(problems).toEqual([]);
  });

  it("every opening crisis of every era, for a side and an outsider, carries its ask", () => {
    const loader = createDataLoader();
    const problems: string[] = [];
    for (const s of loader.loadAvailableScenarios())
      for (const sit of s.situations.filter((x) => x.phase === "ACTIVE"))
        for (const player of [...sit.countries.slice(0, 2), "BRA"]) {
          let w: WorldState;
          try {
            w = loader.newGame({ scenarioId: s.id, playerCountryId: player, mode: "TERM", seed: 5, opening: sit.id });
          } catch {
            continue;
          }
          problems.push(...askProblems(`${s.id} ${sit.id} ${player}`, w.pendingDecisions[0]?.ask));
        }
    expect(problems).toEqual([]);
  });

  it("every meeting on the control seeds' calendars carries its ask", () => {
    const problems: string[] = [];
    for (const code of CONTROL_SEEDS)
      for (const m of playControl(code, "staff", 12).months)
        for (const mtg of m.before.agenda) problems.push(...askProblems(`${code} m${m.before.turn} ${mtg.title}`, mtg.ask));
    expect(problems).toEqual([]);
  });
});
