/**
 * The facts that live in engine code (design code-lines.json "facts", design review 2.3 and 8.5):
 * each rule with its guard. The facts in data (flashpoints, scenarios, events) are the content
 * consultant's, in tests/regressions.
 */
import { describe, expect, it } from "vitest";
import { generateDeterministicIntents } from "../../src/agents/fallback.js";
import { CALL_POOLS } from "../../src/core/callPools.js";
import { areNeighbors, encounterAtSea, raiseCrisis, templateWeight } from "../../src/core/crises.js";
import { createDataLoader } from "../../src/core/data-loader.js";
import { opposingCamps } from "../../src/core/era.js";
import { generateAgenda } from "../../src/core/meetings.js";
import { generateNewspaper } from "../../src/core/newspaper.js";
import { SeededRandom } from "../../src/core/seed.js";
import type { WarMonthSummary } from "../../src/core/systems/military.js";
import { TurnEngine } from "../../src/core/turn.js";
import type { WorldState } from "../../src/core/types.js";
import { CONTROL_SEEDS, playControl } from "../fixtures/control.js";

const loader = createDataLoader();
const game = (scenarioId: string, playerCountryId: string, seed = 11): WorldState =>
  loader.newGame({ scenarioId, playerCountryId, seed, mode: "TERM", whatIf: true });
const war = (w: WorldState, a: string, b: string) => {
  for (const [x, y] of [[a, b], [b, a]]) {
    const c = w.countries.find((k) => k.id === x);
    if (c && !c.atWarWith.includes(y)) c.atWarWith.push(y);
  }
};
const text = (d: { title: string; situation: string; ask?: string; options: Array<{ label: string; description: string }> }) =>
  [d.title, d.situation, d.ask ?? "", ...d.options.flatMap((o) => [o.label, o.description])].join(" ");

describe("the generated crises tell the truth", () => {
  it("F-05-82 refugees: in the 2026 world as Egypt, with Israel at war with Iran, Israel is never the source", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = game("2026", "EGY", seed);
      war(w, "ISR", "IRN");
      const e = raiseCrisis(w, "refugee_wave", new SeededRandom(seed));
      if (!e?.decision) continue;
      expect(e.decision.affectedCountries[1], `seed ${seed}: ${e.title}`).not.toBe("ISR");
      expect(text(e.decision)).not.toMatch(/third country/i);
    }
  });

  it("F-05-82 Rafah: the Egypt card names Gaza's crossing, never the West Bank, and the Palestinian seat is not its first country", () => {
    const w = game("2026", "EGY");
    const g = w.hotspots.find((h) => h.id === "GAZA");
    if (!g) throw new Error("no Gaza in 2026");
    g.humanitarian = 80;
    const e = raiseCrisis(w, "gaza_crossings", new SeededRandom(3));
    expect(e?.decision?.title).toContain("Rafah");
    expect(e?.decision?.affectedCountries.slice(0, 2)).toEqual(["EGY", g.occupier]);
    expect(e?.decision?.affectedCountries[1]).not.toBe(g.people);
    expect(text(e?.decision ?? { title: "", situation: "", options: [] })).not.toMatch(/West Bank/);
  });

  it("the military incident: a shared border or two coastlines, never a landlocked rival across a third state", () => {
    let seen = 0;
    for (const [seat, rival] of [["EGY", "ETH"], ["IND", "PAK"], ["USA", "IRN"], ["DEU", "RUS"], ["CHN", "TWN"], ["SAU", "IRN"]]) {
      const w = game("2026", seat);
      const me = w.countries.find((c) => c.id === seat);
      const them = w.countries.find((c) => c.id === rival);
      if (!me || !them) continue;
      me.relations[rival] = -80;
      me.atWarWith = me.atWarWith.filter((x) => x !== rival);
      const e = raiseCrisis(w, "military_incident", new SeededRandom(5));
      if (!e?.decision) continue;
      const r = w.countries.find((c) => c.id === e.decision?.affectedCountries[1]);
      if (!r) continue;
      expect(areNeighbors(me, r) || encounterAtSea(me, r), `${seat} and ${r.id}`).toBe(true);
      expect(e.title, e.title).not.toMatch(/[\u2013\u2014]/);
      expect(text(e.decision), e.title).not.toMatch(/edge of your airspace/);
      if (seat === "EGY") expect(r.id).not.toBe("ETH");
      seen++;
    }
    expect(seen).toBeGreaterThanOrEqual(4);
  });
});

describe("the calls tell the truth (24 months on the control seeds)", () => {
  const games = (["none", "guided"] as const).flatMap((p) => CONTROL_SEEDS.map((code) => playControl(code, p, 24)));

  it("F-05-82 no call says sanctions unless the player ordered something on the caller last month, none from a state without a parliament says parliament", () => {
    let calls = 0;
    for (const g of games)
      for (const m of g.months)
        for (const x of m.before.agenda.filter((a) => a.kind === "CALL")) {
          calls++;
          const words = text(x);
          const caller = m.before.countries.find((c) => c.id === x.withCountry);
          if (/sanction/i.test(words) && x.urgency !== "URGENT") {
            const ordered = (m.before.turnReport?.orders ?? []).some((o) => o.target === x.withCountry);
            expect(ordered, `${x.title}: ${words.slice(0, 160)}`).toBe(true);
          }
          if (caller && caller.regimeType !== "DEMOCRACY") expect(words, x.title).not.toMatch(/parliament/i);
        }
    expect(calls).toBeGreaterThan(100);
  });

  it("F-05-90 a war with no ground front: the war cabinet and the call about it name no troops, soil, withdrawal or front line", () => {
    const w = game("2026", "USA");
    w.countries.find((c) => c.id === "USA")?.atWarWith.push("IRN");
    w.countries.find((c) => c.id === "IRN")?.atWarWith.push("USA");
    for (const [by, target] of [["USA", "IRN"], ["IRN", "USA"]]) {
      const x = structuredClone(w);
      x.director.shocks.push({ kind: "WAR_START", by, target, turn: x.turn } as never);
      const agenda = generateAgenda(x);
      const urgent = agenda.filter((a) => a.urgency === "URGENT");
      expect(urgent.length, `${by} attacks`).toBeGreaterThan(0);
      for (const a of urgent) expect(text(a), `${by} attacks: ${a.title}`).not.toMatch(/troops|soil|withdraw|across the line|forward units/i);
    }
    // The war call by ask (Terms) is true of any war: "Demand they stop first", never a withdrawal
    const terms = CALL_POOLS.find((p) => p.kind === "terms");
    const words = JSON.stringify(terms);
    expect(words).toContain("Demand they stop first");
    expect(words).not.toMatch(/troops|soil|withdraw/i);
  });
});

describe("the 1990 world says nothing of later years", () => {
  it("no Gaza crossings, no Gaza board; the raids are the uprising's; the outbreak is quarantine", () => {
    const rng = new SeededRandom(2);
    const psx = game("1990", "PSX");
    const g = psx.hotspots.find((h) => h.id === "GAZA");
    if (g) {
      g.humanitarian = 90;
      g.phase = "CEASEFIRE";
    }
    expect(templateWeight(psx, "pa_gaza_role", rng)).toBe(0);
    expect(templateWeight(game("1990", "EGY"), "gaza_crossings", rng)).toBe(0);
    const isr = game("1990", "ISR");
    const ig = isr.hotspots.find((h) => h.id === "GAZA");
    if (ig) ig.humanitarian = 90;
    expect(templateWeight(isr, "gaza_crossings", rng)).toBe(0);
    const wb = psx.hotspots.find((h) => h.id === "WEST_BANK");
    if (wb) wb.violence = 80;
    const raid = raiseCrisis(psx, "westbank_raid", rng);
    expect(raid?.title).toMatch(/^Curfew and army raids in /);
    expect(text(raid?.decision ?? { title: "", situation: "", options: [] })).not.toMatch(/drone|coordination|Authority/i);
    expect(raid?.decision?.options.find((o) => o.id === "suspend")?.you).toBe("You called a general strike.");
    const flu = raiseCrisis(game("1990", "FRA"), "shock_pandemic", rng);
    expect(flu?.decision?.options[0].label).toBe("Close schools and quarantine the sick");
    expect(flu?.decision?.options[0].you).toBe("You closed schools and quarantined the sick.");
  });

  it("the trade deal: no partner across the era's camps, and a base asked only of a much smaller state without the bomb", () => {
    for (const seat of ["POL", "CUB", "IND", "FRA", "JPN", "TUR"]) {
      const w = game("1990", seat);
      const e = raiseCrisis(w, "trade_offer", new SeededRandom(4));
      const p = e?.decision?.affectedCountries[1];
      if (p) {
        expect(opposingCamps(w, seat, p), `${seat} offered by ${p}`).toBe(false);
        expect(e?.decision?.situation).toContain("credit, factories");
      }
    }
    // Japan never asks the United States for a base; Britain has the bomb; a small state is asked
    expect(raiseCrisis(game("2026", "USA"), "deal_strings", new SeededRandom(4))).toBeNull();
    expect(raiseCrisis(game("2026", "GBR"), "deal_strings", new SeededRandom(4))).toBeNull();
    expect(raiseCrisis(game("2026", "PHL"), "deal_strings", new SeededRandom(4))?.decision).toBeTruthy();
  });
});

describe("the paper: no one gains the upper hand in a month the player struck nothing", () => {
  const w = game("2026", "USA");
  const summary = (attackerId: string, defenderId: string, delta: number): WarMonthSummary =>
    ({ war: { attackerId, defenderId }, delta, attackerCasualties: 100, defenderCasualties: 100, ended: null }) as never;

  it("F-05-91 the air line takes the stall wording from the same draw, so the stream is unchanged", () => {
    for (let seed = 1; seed <= 9; seed++) {
      const a = new SeededRandom(seed);
      const b = new SeededRandom(seed);
      const quiet = generateNewspaper(w, [], [summary("USA", "IRN", 5)], [], a, false);
      const struck = generateNewspaper(w, [], [summary("USA", "IRN", 5)], [], b, true);
      expect(quiet[0].headline, `seed ${seed}`).not.toMatch(/UPPER HAND|UNANSWERED|TIGHTENS ITS GRIP/);
      expect(quiet[0].description).toContain("no end in sight");
      expect(a.next()).toBe(b.next());
      expect(struck[0].headline).toMatch(/^UNITED STATES /);
    }
    // Others' air wars and the player's ground wars keep their wording
    const others = generateNewspaper(w, [], [summary("ISR", "IRN", 5)], [], new SeededRandom(1), false);
    expect(others[0].headline).toMatch(/^ISRAEL /);
  });

  it("F-05-91 in play: a month the player kept the pause in its air war never reads the upper hand", () => {
    const engine = new TurnEngine();
    let x = game("2026", "USA", 21);
    war(x, "USA", "IRN");
    if (!x.wars.some((k) => [k.attackerId, k.defenderId].includes("IRN")))
      x.wars.push({ ...(x.wars[0] ?? {}), attackerId: "USA", defenderId: "IRN" } as never);
    for (let t = 0; t < 8 && !x.gameOver; t++) {
      x = engine.executeTurn(x, [], generateDeterministicIntents(x), []).newState;
      for (const s of x.newspaper.filter((n) => n.relatedCountries.includes("USA") && n.category === "WAR"))
        expect(s.headline, `m${t + 1}`).not.toMatch(/UNITED STATES (GAINS THE UPPER HAND|STRIKES DEEP|TIGHTENS)/);
    }
  });
});
