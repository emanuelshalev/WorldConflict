/**
 * Play pass, iteration 5: the flashpoint control seeds (scenarios.yaml), plus extra seeds on the same
 * seats for the habits' win rates, 12 months, through the engine and the advice payload the API
 * returns (buildAdvice). The real-decision test is iteration 4's (runs/iter-04/play-pass/calls.ts),
 * so the numbers compare; a second count adds the month's staged "one more" meeting card.
 * Habits:
 *   chief:   the Chief of Staff's pick on every call (Guide me), the stack approved (iteration 4's headline)
 *   staff:   approve all: Choose all recommended on the stack, every call left on its default
 *   none:    always the default: every card left on its default, no order
 *   pass:    skip all: nothing sent, no order (a crisis passes until its deadline, then its default)
 *   mission: always the mission card (callpush: the mission card, else the calm one the bank can pay,
 *            and every mission-move order the bank can pay), the stack approved
 *   smart:   the harness's competent player, for reference
 *   node node_modules/tsx/dist/cli.mjs <this> [extraSeeds=11] [out.jsonl] [policies]
 */
import fs from "node:fs";
import { generateDeterministicIntents } from "../../../../../../src/agents/fallback.js";
import { answerCost, buildAdvice, type CallCard, type YourCall } from "../../../../../../src/core/advisors.js";
import { createDataLoader } from "../../../../../../src/core/data-loader.js";
import { impactContext, itemPrices, optionImpact } from "../../../../../../src/core/missionImpact.js";
import { objectiveStatus } from "../../../../../../src/core/objectives.js";
import { parseSeedCode } from "../../../../../../src/core/reveal.js";
import { SeededRandom } from "../../../../../../src/core/seed.js";
import { TurnEngine } from "../../../../../../src/core/turn.js";
import type { Action, Meeting, WorldState } from "../../../../../../src/core/types.js";
import { decide, playerOrders, staffMonth, withDefaults } from "../../../../../../scripts/policies.js";

const CONTROL = [
  ["maya", "CO-UKR-MAYA1"],
  ["olivia", "CA-USA-OLIV1"],
  ["ruth", "CO-UKR-RUTH1"],
  ["noah", "HC-ARE-NOAH1"],
  ["priya", "CO-UKR-PRIY1"],
  ["sam", "SL-CHN-SAM01"],
  ["leo", "QU-CHN-LEO01"],
  ["ben", "HC-USA-BEN01"],
  ["victor", "BA-ARE-VIC01"],
  ["salma", "FO-EGY-SALM1"],
] as const;
const [extraArg = "11", out = "play5.jsonl", polArg = "chief,staff,none,pass,mission,smart"] = process.argv.slice(2);
const EXTRA = Array.from({ length: Number(extraArg) }, (_, g) => 1000 + g * 7919);
const POLICIES = polArg.split(",");
const loader = createDataLoader();
const fps = loader.loadAvailableFlashpoints();
const outF = fs.openSync(out, "w");

type Cand = Pick<CallCard, "id" | "label" | "helps" | "hurts" | "breaks" | "bonusHelps" | "bonusHurts" | "pc" | "successChance" | "home">;
const vec = (c: Cand) => [
  3 * c.helps.length - 4 * c.hurts.length - 20 * c.breaks.length,
  c.bonusHelps.length - c.bonusHurts.length,
  -c.pc,
  c.successChance ?? 100,
  c.home,
];
const geq = (a: number[], b: number[]) => a.every((x, i) => x >= b[i]);
const goalSig = (c: Cand) => JSON.stringify([c.helps, c.hurts, c.breaks, c.bonusHelps, c.bonusHurts].map((x) => [...x].sort()));
const LEAVE: Cand = { id: "leave", label: "leaving it", helps: [], hurts: [], breaks: [], bonusHelps: [], bonusHurts: [], pc: 0, successChance: null, home: 0 };

/** Iteration 4's test on a set of candidate outcomes (a material, b no dominant answer). */
function test(cands: Cand[], backed: Cand[]) {
  const reasons: string[] = [];
  const sigs = new Set(cands.map(goalSig));
  const homes = cands.map((c) => c.home);
  const material = sigs.size >= 2 || Math.max(...homes) - Math.min(...homes) >= 6;
  if (!material) reasons.push("cosmetic");
  const dom = cands.find((a) => cands.every((b) => a === b || geq(vec(a), vec(b))));
  const domGoals = cands.find((a) => cands.every((b) => a === b || geq(vec(a).slice(0, 2), vec(b).slice(0, 2))));
  if (dom) reasons.push(`dominant: ${dom.label}`);
  else if (backed.length === 1 && domGoals && domGoals.id === backed[0].id) reasons.push(`advisers agree, best on goals: ${domGoals.label}`);
  return reasons;
}

/** A call (crisis or move), as iteration 4 judged it. Leaving before the deadline is free (Let pass). */
function judge(world: WorldState, call: YourCall) {
  const d = world.pendingDecisions.find((x) => x.id === call.id);
  const free = call.kind === "move" || (d ? world.turn <= d.deadlineTurn - 1 : false);
  const open = call.cards.filter((c) => !c.blocked);
  const def = call.cards.find((c) => c.id === call.skip.optionId);
  const leave = free ? LEAVE : (def ?? null);
  const cands = [...open, ...(leave && !open.some((c) => c.id === leave.id) ? [leave] : [])];
  const reasons = test(cands, call.cards.filter((c) => c.advisers.length > 0));
  return { free, real: reasons.length === 0, reasons, trade: call.trade };
}

/** The staged "one more" meeting card, judged the same way (its deputy is the leave outcome). */
function judgeMeeting(world: WorldState, m: Meeting) {
  const ctx = impactContext(world);
  const prices = itemPrices(world, m, ctx);
  const cands: Cand[] = m.options.map((o) => {
    const i = optionImpact(world, o, ctx);
    const e = o.effects as Record<string, number>;
    return {
      id: o.id,
      label: o.label,
      helps: i.helps,
      hurts: i.hurts,
      breaks: i.breaks,
      bonusHelps: i.bonusHelps,
      bonusHurts: i.bonusHurts,
      pc: o.id === m.defaultOptionId ? 0 : answerCost(o, prices),
      successChance: null,
      home: (e.approval ?? 0) + (e.stability ?? 0) + (e.legitimacy ?? 0),
    };
  });
  const open = cands.filter((c) => c.pc <= world.politicalCapital);
  const reasons = test(open.length ? open : cands, []);
  return { real: reasons.length === 0, reasons, kind: m.kind, title: m.title };
}

const strip = ({ label: _l, ...a }: Action & { label: string }): Action => a;

function month(world: WorldState, policy: string, rng: SeededRandom) {
  if (policy === "pass") return { decisions: [], orders: [] as Action[] };
  if (policy === "none") return { decisions: withDefaults(world, []), orders: [] as Action[] };
  if (policy === "smart" || policy === "random")
    return {
      decisions: decide(policy, [...world.pendingDecisions, ...(world.agenda ?? []).slice(0, 3)], rng, world),
      orders: playerOrders(policy, world, rng),
    };
  const p = policy === "mission" ? "callpush" : policy;
  const m = staffMonth(world, p);
  return { decisions: m.decisions, orders: m.orders };
}

const games: Array<{ who: string; code: string; seed: number; fpId: string; seat: string; control: boolean }> = [];
for (const [who, code] of CONTROL) {
  const parsed = parseSeedCode(code, fps);
  if (!parsed?.flashpointId) throw new Error(`bad code ${code}`);
  games.push({ who, code, seed: parsed.seed, fpId: parsed.flashpointId, seat: parsed.playerCountryId, control: true });
}
const seats = [...new Map(games.map((g) => [`${g.fpId}:${g.seat}`, g])).values()];
for (const s of seats)
  for (const seed of EXTRA) games.push({ who: "extra", code: "", seed, fpId: s.fpId, seat: s.seat, control: false });

for (const g of games)
  for (const policy of POLICIES) {
    const f = fps.find((x) => x.id === g.fpId);
    if (!f) continue;
    let world = loader.newGame({ scenarioId: f.scenarioId, playerCountryId: g.seat, seed: g.seed, mode: "FLASHPOINT", flashpointId: f.id });
    const engine = new TurnEngine();
    const rng = new SeededRandom(g.seed ^ 0x5eed);
    for (let t = 0; t < 12 && !world.gameOver; t++) {
      const advice = buildAdvice(world);
      const seq = advice.sequence;
      const moreMeeting = seq?.more ? (world.agenda ?? []).find((m) => m.id === seq.more) : undefined;
      const calls = advice.calls.map((c) => ({ id: c.id, kind: c.kind, title: c.title, guide: c.guide, ...judge(world, c), cards: c.cards.map((x) => ({ l: x.label, s: x.side, a: x.advisers, h: x.helps, x: [...x.hurts, ...x.breaks], pc: x.pc, home: x.home, b: !!x.blocked })) }));
      const more = moreMeeting ? judgeMeeting(world, moreMeeting) : null;
      const row = {
        who: g.who,
        code: g.code,
        control: g.control,
        fp: g.fpId,
        seat: g.seat,
        policy,
        seed: g.seed,
        month: world.turn + 1,
        bank: world.politicalCapital,
        crises: world.pendingDecisions.length,
        meetings: (world.agenda ?? []).length,
        staged: [seq?.lead, seq?.move, seq?.more].filter(Boolean).length,
        stack: seq?.stack.length ?? 0,
        unmet: objectiveStatus(world).filter((s) => !s.bonus && !s.met).length,
        real: calls.some((c) => c.real),
        realStaged: calls.some((c) => c.real) || !!more?.real,
        trade: calls.some((c) => c.trade),
        calls,
        more,
      };
      fs.writeSync(outF, `${JSON.stringify(row)}\n`);
      const { decisions, orders } = month(world, policy, rng);
      world = engine.executeTurn(world, orders.map((a) => ("label" in a ? strip(a as Action & { label: string }) : a)), generateDeterministicIntents(world), decisions).newState;
    }
    fs.writeSync(
      outF,
      `${JSON.stringify({ end: true, who: g.who, control: g.control, fp: g.fpId, seat: g.seat, policy, seed: g.seed, months: world.turn, victory: world.outcome?.victory ?? false, stars: world.outcome?.stars ?? 0, reason: world.gameOver?.reason ?? null })}\n`,
    );
  }
fs.closeSync(outF);
