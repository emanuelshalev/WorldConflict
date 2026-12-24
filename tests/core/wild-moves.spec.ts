import { describe, expect, it } from "vitest";
import { generateDeterministicIntents } from "../../src/agents/fallback.js";
import { createDataLoader } from "../../src/core/data-loader.js";
import { ceasefireChance, REFUSAL_MEMORY, talksAgainTurn } from "../../src/core/systems/diplomacy.js";
import { startWar } from "../../src/core/systems/military.js";
import { TurnEngine } from "../../src/core/turn.js";
import { monthInput } from "../../src/core/replay.js";
import { type Action, MonthInputSchema, type WorldState } from "../../src/core/types.js";
import { staffMonth, withDefaults } from "../../scripts/policies.js";
import { CONTROL_SEEDS, newControlWorld, playControl, UKR_CONTROL } from "../fixtures/control.js";

/**
 * F-02-3: wild moves have loud consequences (CLAUDE.md invariants). Leo, playing the Hormuz
 * Convoy as the United States, queued "Strike nuclear sites in China" in month 1: China only
 * denounced him and his approval went up. Nuclear use must bring the global embargo, the
 * retaliation risk, war, a collapse of approval and legitimacy at home, and a big moment.
 */

const loader = createDataLoader();
const step = (w: WorldState, orders: Action[] = []) =>
  new TurnEngine().executeTurn(w, orders, generateDeterministicIntents(w), []).newState;
const get = (w: WorldState, id: string) => w.countries.find((c) => c.id === id)!;

describe("a strike on a nuclear power in peacetime (Leo's month 1)", () => {
  const start = loader.newGame({
    scenarioId: "2026",
    playerCountryId: "USA",
    seed: 4,
    mode: "FLASHPOINT",
    flashpointId: "hormuz-convoy",
  });
  const after = step(start, [
    { type: "MILITARY_AIRSTRIKE", targetCountryId: "CHN", params: { targetType: "NUCLEAR" } },
  ]);
  const usa0 = get(start, "USA");
  const usa = get(after, "USA");
  const report = after.turnReport!;

  it("is answered with war, not a denunciation", () => {
    expect(get(start, "USA").atWarWith).not.toContain("CHN");
    expect(usa.atWarWith).toContain("CHN");
    expect(after.wars.some((w) => w.attackerId === "CHN" && w.defenderId === "USA")).toBe(true);
    expect(after.newspaper.some((n) => /WAR: China attacks United States/.test(n.headline))).toBe(true);
  });

  it("costs approval and legitimacy at home and shocks world tension", () => {
    expect(usa.approval).toBeLessThan(usa0.approval);
    expect(usa.legitimacy).toBeLessThan(usa0.legitimacy);
    expect(after.globalTension).toBeGreaterThan(start.globalTension + 8);
  });

  it("is a big moment, and the order says what it did: no damage to a hardened arsenal, and war", () => {
    expect(report.moments).toContain("ACT OF WAR");
    const o = report.orders.find((x) => x.type === "MILITARY_AIRSTRIKE");
    expect(o?.status).toMatch(/NO_EFFECT|FAILED/);
    expect(o?.reason).toMatch(/declaration of war/);
  });
});

describe("nuclear use", () => {
  function nuked(seed: number) {
    let w = loader.newGame({ scenarioId: "2026", playerCountryId: "USA", seed, mode: "TERM" });
    if (!get(w, "USA").atWarWith.includes("IRN")) startWar(w, "USA", "IRN");
    const before = structuredClone(w);
    w = step(w, [{ type: "NUCLEAR_STRIKE", targetCountryId: "IRN" } as Action]);
    return { before, after: w };
  }

  it("brings the global embargo, collapsing relations, approval and legitimacy, and a big moment", () => {
    const { before, after } = nuked(11);
    const usa0 = get(before, "USA");
    const usa = get(after, "USA");
    expect(usa.underGlobalEmbargo).toBe(true);
    expect(usa.approval).toBeLessThanOrEqual(usa0.approval - 15);
    expect(usa.legitimacy).toBeLessThanOrEqual(usa0.legitimacy - 10);
    // Every state turns on the striker, friends included
    expect(get(after, "GBR").relations.USA).toBeLessThan(get(before, "GBR").relations.USA - 40);
    expect(after.globalTension).toBeGreaterThan(before.globalTension + 15);
    expect(after.turnReport?.moments).toContain("NUCLEAR STRIKE");
    expect(after.turnReport?.causes.some((c) => /nuclear weapon/.test(c))).toBe(true);
    expect(after.newspaper[0]?.category).toBe("NUCLEAR");
    const o = after.turnReport?.orders.find((x) => x.type === "NUCLEAR_STRIKE");
    expect(o?.status).toBe("DONE");
  });

  it("striking a nuclear-armed enemy brings retaliation and the end of the world", () => {
    let w = loader.newGame({ scenarioId: "2026", playerCountryId: "USA", seed: 3, mode: "TERM" });
    startWar(w, "USA", "CHN");
    w = step(w, [{ type: "NUCLEAR_STRIKE", targetCountryId: "CHN" } as Action]);
    expect(w.gameOver?.reason).toBe("NUCLEAR_HOLOCAUST");
  });
});

// QA3R-3h: one Propose ceasefire a month ended the Ukraine war in month 3 at a stalemate on all
// three Ukraine control seeds (the chance was rolled again every month with no memory). A side
// that refuses does not talk again for REFUSAL_MEMORY months; after the pause the odds are full.
describe("a ceasefire offer every month does not end a stalemate by repetition (QA3R-3h)", () => {
  const war = (w: WorldState) =>
    w.wars.find((x) => [x.attackerId, x.defenderId].sort().join() === "RUS,UKR");
  it("Ukraine control seeds, an offer to Russia every month: a stalemate never ends by repetition", () => {
    let ended = 0;
    let early = 0;
    for (const code of UKR_CONTROL) {
      const g = playControl(code, "cease");
      for (const m of g.months) {
        const before = war(m.before);
        if (!before || war(m.after)) continue;
        ended += 1;
        const front = before.frontline;
        if (front < 40 || front > 60) continue;
        // The offer that ended it was not heard inside the pause after a refusal
        const turn = m.before.turn;
        const cooling = (before.refusedTurns ?? []).filter((t) => t < turn && turn - t <= REFUSAL_MEMORY);
        expect(cooling, `${code}: ended in month ${turn + 1} at ${front}`).toEqual([]);
        if (turn + 1 < 6) early += 1;
      }
    }
    // The finding: every seed ended in month 3 at a stalemate. A first offer can still land early
    // (more capital under the month's rules lets it be made sooner), never on every seed
    expect(early).toBeLessThan(UKR_CONTROL.length);
    // Still achievable: persistence ends the war within the year on at least one seed
    expect(ended).toBeGreaterThanOrEqual(1);
  });

  it("after a refusal the other side will not talk for two months, then the odds are back", () => {
    const w = playControl("CO-UKR-PRIY1", "none", 1).months[0].before;
    const x = structuredClone(war(w)!);
    const ukr = get(w, "UKR");
    const rus = get(w, "RUS");
    const full = ceasefireChance(x, ukr, rus, 5);
    expect(full).toBeGreaterThan(0);
    x.refusedTurns = [4];
    expect(ceasefireChance(x, ukr, rus, 5)).toBe(0);
    expect(ceasefireChance(x, ukr, rus, 6)).toBe(0);
    expect(ceasefireChance(x, ukr, rus, 7)).toBeCloseTo(full);
    expect(talksAgainTurn(x)).toBe(7);
    // The winner who can dictate terms still takes a peace at once
    const lost = { ...x, frontline: x.attackerId === "RUS" ? 95 : 5 };
    expect(ceasefireChance(lost, ukr, rus, 5)).toBeGreaterThan(0);
  });
});

/**
 * F-04-7 (iteration 4 customer round, REGRESSED F-02-3): the player's act of war is the story of
 * the month. Leo (QU-CHN-LEO01) declared war on Taiwan in month 8 and the result card led with a
 * Japanese ultimatum answer; his "Strike first" crisis answer was led by a Belarus treaty; Dan's
 * strike on Turkey shared the month with Erdogan's warm call. A declaration of war, an airstrike
 * or a nuclear strike (an order, or a crisis answer that sets one off) leads yourMove, the
 * highlight and the paper, and the country it hit never answers a call warmly that month.
 */
describe("F-04-7: the player's act of war leads the result card and the paper", () => {
  const ACTS = new Set(["DIPLOMACY_DECLARE_WAR", "MILITARY_AIRSTRIKE", "NUCLEAR_STRIKE"]);
  const engine = new TurnEngine();

  /** Play `code` on the chief's month up to month `upTo` (1-based), then the month with `extra` orders and `swap` answers. */
  function month(code: string, upTo: number, extra: Action[] = [], swap: Record<string, string> = {}) {
    let w = newControlWorld(code);
    for (let t = 1; t < upTo && !w.gameOver; t++) {
      const s = staffMonth(w, "chief");
      w = engine.executeTurn(w, s.orders, generateDeterministicIntents(w), s.decisions).newState;
    }
    const s = staffMonth(w, "chief");
    const decisions = s.decisions.filter((d) => !(d.decisionId in swap));
    for (const [decisionId, optionId] of Object.entries(swap)) decisions.push({ decisionId, optionId });
    const after = engine.executeTurn(w, [...s.orders, ...extra], generateDeterministicIntents(w), decisions).newState;
    return { before: w, after, report: after.turnReport! };
  }

  /** A warm reply from the leader of a country the player struck this month (a call or a visit;
   *  a crisis answer's reaction is a voice at home). */
  function warmFromStruck(report: NonNullable<WorldState["turnReport"]>, struck: string[]) {
    return report.decisions.filter(
      (d) =>
        d.kind !== "CRISIS" && d.withCountry && struck.includes(d.withCountry) && d.attended !== false && d.reaction?.tone === "warm",
    );
  }

  it("F-04-7: Leo month 8, Declare war on Taiwan leads yourMove, the highlight and the paper", () => {
    const { after, report } = month("QU-CHN-LEO01", 8, [{ type: "DIPLOMACY_DECLARE_WAR", targetCountryId: "TWN" }]);
    const i = report.orders.findIndex((o) => o.type === "DIPLOMACY_DECLARE_WAR");
    expect(report.orders[i]?.status).not.toBe("REFUSED");
    expect(report.yourMove, JSON.stringify(report.decisions.map((d) => d.choice))).toEqual({ ref: "order", index: i });
    expect(report.highlight).toEqual({ ref: "order", index: i });
    const lead = after.newspaper.find((n) => n.relatedCountries.includes("CHN"));
    expect(lead?.headline).toMatch(/Taiwan|TAIWAN|war|WAR/);
    expect(lead?.relatedCountries).toContain("TWN");
    expect(warmFromStruck(report, ["TWN"])).toEqual([]);
  });

  it("F-04-7: Dan month 12, an airstrike on Turkey leads, and Erdogan does not answer warmly", () => {
    const { report } = month("T2026-RUS-DAN01", 12, [
      { type: "MILITARY_AIRSTRIKE", targetCountryId: "TUR", params: { targetType: "NUCLEAR" } },
    ]);
    const i = report.orders.findIndex((o) => o.type === "MILITARY_AIRSTRIKE");
    expect(report.orders[i]?.status).not.toBe("REFUSED");
    expect(report.yourMove).toEqual({ ref: "order", index: i });
    expect(warmFromStruck(report, ["TUR"])).toEqual([]);
  });

  it("F-04-7: you take a leader's call and strike their country the same month: the strike leads, the call is not warm", () => {
    let checked = 0;
    for (const code of CONTROL_SEEDS) {
      let w = newControlWorld(code);
      for (let t = 0; t < 12 && !w.gameOver; t++) {
        const s = staffMonth(w, "chief");
        const call = w.agenda.find(
          (m) =>
            (m.kind === "CALL" || m.kind === "VISIT") &&
            m.withCountry &&
            m.withCountry !== w.playerCountryId &&
            s.decisions.some((d) => d.decisionId === m.id),
        );
        if (call?.withCountry) {
          const strike: Action = { type: "MILITARY_AIRSTRIKE", targetCountryId: call.withCountry, params: { targetType: "MILITARY" } };
          const after = engine.executeTurn(w, [...s.orders, strike], generateDeterministicIntents(w), s.decisions).newState;
          const report = after.turnReport!;
          const i = report.orders.findIndex((o) => o.type === "MILITARY_AIRSTRIKE");
          if (i >= 0 && report.orders[i].status !== "REFUSED") {
            const at = `${code} month ${t + 1}, strike on ${call.withCountry} after "${call.title}"`;
            expect(report.yourMove, at).toEqual({ ref: "order", index: i });
            const warm = warmFromStruck(report, [call.withCountry]);
            expect(warm.map((x) => `${x.headline}: ${x.reaction?.line}`), at).toEqual([]);
            checked++;
            break;
          }
        }
        w = engine.executeTurn(w, s.orders, generateDeterministicIntents(w), s.decisions).newState;
      }
    }
    expect(checked, "control seeds with a call and a strike on its country").toBeGreaterThanOrEqual(4);
  });

  it("F-04-7: a crisis answer that sets off a strike or a war leads yourMove (control seeds, Choose all and chief, 18 months)", () => {
    let checked = 0;
    // staff is Choose all recommended (Leo, QU-CHN-LEO01 month 6: Strike first was led by Sign the treaty)
    for (const policy of ["staff", "chief"])
    for (const code of CONTROL_SEEDS) {
      let w = newControlWorld(code);
      for (let t = 0; t < 18 && !w.gameOver; t++) {
        const s = staffMonth(w, policy);
        for (const d of w.pendingDecisions) {
          const opt = d.options.find((o) => o.actions.some((a) => ACTS.has(a.type)));
          if (!opt) continue;
          const decisions = [...s.decisions.filter((x) => x.decisionId !== d.id), { decisionId: d.id, optionId: opt.id }];
          const after = engine.executeTurn(w, s.orders, generateDeterministicIntents(w), decisions).newState;
          const report = after.turnReport!;
          const di = report.decisions.findIndex((x) => x.optionId === opt.id && x.title === d.title);
          const struck = opt.actions.filter((a) => ACTS.has(a.type)).map((a) => a.targetCountryId ?? "");
          // the injected act ran (not refused by the engine): the answer is the month's move
          const ran = report.decisions[di]?.status !== "FAILED";
          if (!ran) continue;
          const at = `${policy} ${code} month ${t + 1} "${d.title}: ${opt.label}" (yourMove ${JSON.stringify(report.yourMove)}, decisions ${report.decisions.map((x) => x.choice).join(" | ")})`;
          expect(report.yourMove, at).toEqual({ ref: "decision", index: di });
          expect(warmFromStruck(report, struck).map((x) => `${x.kind} ${x.withCountry} ${x.choice}: ${x.reaction?.who} ${x.reaction?.line}`), at).toEqual([]);
          checked++;
        }
        w = engine.executeTurn(w, s.orders, generateDeterministicIntents(w), s.decisions).newState;
      }
    }
    expect(checked, "crisis answers that strike or declare war on the control seeds").toBeGreaterThanOrEqual(5);
  });
});

/**
 * F-04-2 (iteration 4 customer round, REGRESSED F-02-2 and D84-DESK-TRUTH): Noah (HC-ARE-NOAH1)
 * pressed Execute with nothing chosen; three months in six read "A quiet month: the world moved
 * on its own" while a crisis ran on its default and moved his approval. A crisis left open is the
 * player's move of the month when nothing else was chosen: yourMove names it (the result card's
 * "Left open" line), never empty and never a war front.
 */
describe("F-04-2: an Execute with nothing chosen reports the crisis left open", () => {
  it("F-04-2: HC-ARE-NOAH1, 6 months of Execute alone: a month whose crisis ran on its default leads with it", () => {
    const engine = new TurnEngine();
    let w = newControlWorld("HC-ARE-NOAH1");
    let checked = 0;
    for (let t = 0; t < 6 && !w.gameOver; t++) {
      w = engine.executeTurn(w, [], generateDeterministicIntents(w), []).newState;
      const report = w.turnReport!;
      const ran = report.decisions.filter((d) => d.kind === "CRISIS" && /\(no decision taken\)$/.test(d.choice));
      if (!ran.length) continue;
      const at = `month ${t + 1}: ${report.decisions.map((d) => d.choice).join(" | ")}`;
      expect(report.yourMove, at).toBeDefined();
      expect(report.yourMove?.ref, at).toBe("decision");
      const d = report.decisions[report.yourMove?.index ?? -1];
      expect(d?.kind, at).toBe("CRISIS");
      expect(d?.choice, at).toMatch(/\(no decision taken\)$/);
      checked++;
    }
    expect(checked, "months 3, 4, 5 and 6 of Noah's run").toBeGreaterThanOrEqual(3);
  });
});

/**
 * F-05-159 (the architect's contract): a card the player left on the desk (left alone or skipped)
 * is sent with `left: true`; the engine runs the same answer with the same price and effects, and
 * only the words change: the result, the paper and the debrief read Left open. Never inferred from
 * the default: a pressed default is a choice. Saves keep the field; an old save has none.
 */
describe("a card the player left reads Left open; only the words change", () => {
  const engine = new TurnEngine();
  /**
   * The world without the words a left card changes (the report's choice, attended and reason, the
   * paper's story text, the chronicle's choice). Everything else must match: the highlight and
   * yourMove, the agenda, director.lastUsed, every number.
   */
  const numbers = (w: WorldState) => {
    const x = structuredClone(w) as WorldState;
    for (const d of x.turnReport?.decisions ?? []) {
      const r = d as unknown as Record<string, unknown>;
      delete r.choice;
      delete r.attended;
      delete r.reason;
    }
    for (const n of x.newspaper ?? []) delete (n as unknown as Record<string, unknown>).description;
    for (const m of x.chronicle?.moments ?? []) delete (m as unknown as Record<string, unknown>).choice;
    return x;
  };
  const play = (w: WorldState, decisions: Array<{ decisionId: string; optionId: string; left?: boolean }>) =>
    engine.executeTurn(structuredClone(w), [], generateDeterministicIntents(w), decisions).newState;
  const unmarked = (ds: Array<{ decisionId: string; optionId: string; left?: boolean }>) => ds.map(({ left: _l, ...d }) => d);
  const month = (w: WorldState, p: "none" | "staff") =>
    p === "none" ? { orders: [] as Action[], decisions: withDefaults(w, []) } : staffMonth(w, "staff");
  const LEFT = /\(no decision taken\)$/;

  for (const code of CONTROL_SEEDS)
    for (const p of ["none", "staff"] as const)
      it(`${code}, 12 months on the ${p} play: with and without left the same world (the highlight, director.lastUsed and the agenda included); only the words differ`, () => {
        let L = newControlWorld(code);
        let C = structuredClone(L);
        let marked = 0;
        for (let t = 0; t < 12 && !L.gameOver; t++) {
          const a = month(L, p);
          const b = month(C, p);
          if (p === "none") expect(a.decisions.every((d) => d.left), `${code} month ${t + 1}: the none play marks every default left`).toBe(true);
          L = engine.executeTurn(L, a.orders, generateDeterministicIntents(L), a.decisions).newState;
          C = engine.executeTurn(C, b.orders, generateDeterministicIntents(C), unmarked(b.decisions)).newState;
          const at = `${code} ${p} month ${t + 1}`;
          expect(L.turnReport?.highlight, `${at}: the highlight`).toEqual(C.turnReport?.highlight);
          expect(L.turnReport?.yourMove, `${at}: your move`).toEqual(C.turnReport?.yourMove);
          expect(L.director.lastUsed, `${at}: director.lastUsed`).toEqual(C.director.lastUsed);
          expect((L.agenda ?? []).map((m) => m.id), `${at}: the agenda`).toEqual((C.agenda ?? []).map((m) => m.id));
          expect(numbers(L), `${at}: the whole world`).toEqual(numbers(C));
          const dl = L.turnReport?.decisions ?? [];
          const dc = C.turnReport?.decisions ?? [];
          dl.forEach((d, i) => {
            if (d.kind !== "CRISIS" || !LEFT.test(d.choice) || LEFT.test(dc[i]?.choice ?? "")) return;
            marked++;
            expect(d.attended, at).toBe(false);
          });
          // A pressed default is a choice: the unmarked run never reads Left open on a sent answer
          if (p === "none") for (const d of dc) if (d.kind === "CRISIS") expect(d.choice, `${at}: a pressed default`).not.toMatch(LEFT);
        }
        if (p === "none") expect(marked, "the marker was exercised").toBeGreaterThan(0);
      }, 60_000);

  it("the war-highlight case (CA-USA-OLIV1 staff, month 7): at war, the front moved 5 or more, a call left on its default, the press window open; the crisis keeps the highlight it has unmarked, so next month's interview and director.lastUsed match", () => {
    let w = newControlWorld("CA-USA-OLIV1");
    for (let t = 0; t < 6; t++) {
      const m = staffMonth(w, "staff");
      w = engine.executeTurn(w, m.orders, generateDeterministicIntents(w), unmarked(m.decisions)).newState;
    }
    w.director.lastUsed["meet:press"] = -99; // the press window open
    const m = staffMonth(w, "staff");
    expect(m.decisions.some((d) => d.left), "a call left on its default").toBe(true);
    const intents = generateDeterministicIntents(w);
    const L = engine.executeTurn(structuredClone(w), m.orders, structuredClone(intents), m.decisions).newState;
    const C = engine.executeTurn(structuredClone(w), m.orders, structuredClone(intents), unmarked(m.decisions)).newState;
    const war = C.turnReport?.wars[0];
    expect(war, "at war").toBeDefined();
    expect(Math.abs((war?.frontAfter ?? 0) - (war?.frontBefore ?? 0)), "the front moved 5 or more").toBeGreaterThanOrEqual(5);
    expect(L.turnReport?.decisions.some((d) => d.kind === "CRISIS" && LEFT.test(d.choice)), "the left call reads Left open").toBe(true);
    expect(C.turnReport?.highlight?.ref, "unmarked, the crisis leads, not the war").toBe("decision");
    expect(L.turnReport?.highlight, "marked, the same highlight").toEqual(C.turnReport?.highlight);
    expect((L.agenda ?? []).map((a) => a.id)).toEqual((C.agenda ?? []).map((a) => a.id));
    const n = staffMonth(C, "staff");
    const L2 = engine.executeTurn(L, n.orders, generateDeterministicIntents(L), n.decisions).newState;
    const C2 = engine.executeTurn(C, n.orders, generateDeterministicIntents(C), unmarked(n.decisions)).newState;
    expect(C2.director.lastUsed["meet:press"], "the interview ran next month").toBe(C.turn);
    expect(L2.director.lastUsed).toEqual(C2.director.lastUsed);
    expect(numbers(L2)).toEqual(numbers(C2));
  });

  it("a whole Flashpoint played on its defaults ends on the same world with and without left (the benchmarks' none play)", () => {
    let L = loader.newGame({ scenarioId: "2026", flashpointId: "hormuz-convoy", playerCountryId: "USA", seed: 4242 }) as WorldState;
    let C = structuredClone(L);
    for (let t = 0; t < 14 && !L.gameOver; t++) {
      const d = withDefaults(L, []);
      L = play(L, d);
      C = play(C, d.map(({ left: _l, ...x }) => x));
    }
    expect(L.gameOver, "the Flashpoint ends").toBeTruthy();
    expect(numbers(L)).toEqual(numbers(C));
  });

  it("left counts only on the card's default: a marked answer that is not the default pays its price and reads as chosen", () => {
    const w = loader.newGame({ scenarioId: "2026", flashpointId: "hormuz-convoy", playerCountryId: "USA", seed: 4242 }) as WorldState;
    const d = w.pendingDecisions[0];
    const other = d?.options.find((o) => o.id !== (d.defaultOptionId ?? d.options[0]?.id) && /Hit the IRGC navy now/.test(o.label));
    expect(other, "a priced answer that is not the default").toBeDefined();
    if (!d || !other) return;
    const L = play(w, [{ decisionId: d.id, optionId: other.id, left: true }]);
    const C = play(w, [{ decisionId: d.id, optionId: other.id }]);
    // The same price and effects as the answer sent unmarked, and its words say chosen
    expect(L.politicalCapital).toBe(C.politicalCapital);
    expect(L.turnReport?.decisions.find((x) => x.kind === "CRISIS")?.choice).toBe(other.label);
    expect(numbers(L)).toEqual(numbers(C));
  });

  it("saves keep left; an old save without it reads as chosen", () => {
    const input = monthInput([], [{ decisionId: "a", optionId: "x", left: true }, { decisionId: "b", optionId: "y" }]);
    expect(input.decisions).toEqual([{ decisionId: "a", optionId: "x", left: true }, { decisionId: "b", optionId: "y" }]);
    expect(MonthInputSchema.parse(JSON.parse(JSON.stringify(input))).decisions[0].left).toBe(true);
    const old = MonthInputSchema.parse({ actions: [], decisions: [{ decisionId: "a", optionId: "x" }] });
    expect(old.decisions[0].left).toBeUndefined();
    // The engine reads an unmarked answer as chosen
    const w = newControlWorld("HC-ARE-NOAH1");
    const d = w.pendingDecisions[0];
    expect(d).toBeDefined();
    if (!d) return;
    const r = play(w, old.decisions.map(() => ({ decisionId: d.id, optionId: d.defaultOptionId ?? d.options[0].id }))).turnReport;
    expect(r?.decisions.find((x) => x.kind === "CRISIS")?.choice).not.toMatch(/\(no decision taken\)$/);
  });
});
