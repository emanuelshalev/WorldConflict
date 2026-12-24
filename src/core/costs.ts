import type { ConditionStatus } from "./objectives.js";
import { monthlyDefenseBudgetM } from "./systems/military.js";
import type { Action, ActionType, CountryState, WorldState } from "./types.js";

/**
 * Action economy. The player's orders cost Political Capital (PC), the scarce
 * attention, favors and credibility a leader spends each month, while
 * military hardware and nuclear work cost money as a share of the defense
 * budget. Percentages instead of flat dollars keep a 1960 Israel and a 2025
 * United States equally constrained (flat costs paralysed the former and
 * meant nothing to the latter).
 */
export const PC_COSTS: Partial<Record<ActionType, number>> = {
  DIPLOMACY_IMPROVE_RELATIONS: 1,
  DIPLOMACY_DENOUNCE: 0,
  DIPLOMACY_PROPOSE_ALLIANCE: 2,
  DIPLOMACY_BREAK_ALLIANCE: 1,
  DIPLOMACY_DECLARE_WAR: 2,
  DIPLOMACY_PROPOSE_CEASEFIRE: 1,
  DIPLOMACY_MEDIATE: 2,
  MILITARY_MOBILIZE: 1,
  MILITARY_AIRSTRIKE: 1,
  NUCLEAR_FUND_PROGRAM: 1,
  ECONOMY_ADJUST_MILITARY_BUDGET: 1,
  INTEL_GATHER: 1,
  INTEL_COUNTER_INTEL: 1,
  INTEL_PROPAGANDA: 1,
  INTEL_SABOTAGE: 2,
  INTEL_DESTABILIZE: 2,
  INTEL_SUPPORT_REBELS: 2,
  INTEL_MISINFORMATION: 2,
  INTEL_ASSASSINATE: 3,
  INTEL_COUP: 3,
  DOMESTIC_PROPAGANDA: 1,
  DOMESTIC_REFORM: 2,
};

/** Share of the monthly defense budget consumed by military/nuclear orders. */
export const BUDGET_SHARE: Partial<Record<ActionType, number>> = {
  MILITARY_MOBILIZE: 0.12,
  MILITARY_PROCURE: 0.3,
  MILITARY_AIRSTRIKE: 0.08,
  MILITARY_DEPLOY_BORDER: 0.06,
  NUCLEAR_FUND_PROGRAM: 0.15,
};

export const PC_CAP = 6;

/**
 * The price of the mission side (D-84 R6): in a crisis or a meeting, an answer that helps at least
 * one primary goal costs this much more political capital when another answer of the same item
 * helps none. Paid where the decision resolves (turn.ts), from the recorded choice, so replays
 * need no new input. Income and the cap are unchanged.
 */
export const PUSH_PC = 1;

/**
 * Extra capital per answer of one crisis or meeting, by option id (only priced answers appear).
 * `helpsPrimary[i]` says whether option i helps a primary goal (missionImpact.ts optionImpact).
 */
export function answerPrices(optionIds: string[], helpsPrimary: boolean[]): Record<string, number> {
  if (!helpsPrimary.some((h) => !h)) return {};
  const out: Record<string, number> = {};
  optionIds.forEach((id, i) => {
    if (helpsPrimary[i]) out[id] = PUSH_PC;
  });
  return out;
}

/** Player orders per month (crisis-injected orders don't count). */
export const MAX_ORDERS = 6;

export function actionCostPC(action: Action): number {
  return PC_COSTS[action.type] ?? 0;
}

/** Money cost in $M. Procurement may specify an explicit amount in `value`. */
export function actionCostM(action: Action, actor?: CountryState): number {
  if (action.type === "MILITARY_PROCURE" && action.value) return action.value;
  const share = BUDGET_SHARE[action.type];
  if (!share) return 0;
  if (!actor) return 0;
  return Math.round(share * monthlyDefenseBudgetM(actor));
}

/**
 * The Flashpoint months whose end refills 3 capital; from the seventh month's end the refill is
 * 2, as in a Term. With 3 every month the bank sat at 5 or 6 of its 6 in most months of a
 * Flashpoint's second half, so a price of 1 cost nothing real (iteration 5 play pass).
 */
export const FLASHPOINT_RICH_MONTHS = 6;

/**
 * Political Capital earned this month: 2 (3 in a Flashpoint's first six months, +1 on Story).
 * Popularity no longer pays out: a +1 above 70% approval made "address + reform
 * every month" self-funding. Trouble costs nothing either, so a leader in a
 * crisis can still act instead of spiralling.
 */
export function politicalCapitalIncome(world: WorldState, _player: CountryState): number {
  let pc = world.mode === "FLASHPOINT" && world.turn < FLASHPOINT_RICH_MONTHS ? 3 : 2;
  if (world.difficulty === "ANALYST") pc += 1;
  return pc;
}

/**
 * Capital earned by results (the month's rules C2): +1 for each goal still met two month-ends after
 * it was won, once per goal, with next month's income and under the cap. It cannot loop: there are
 * as many payments as goals, and nothing pays for a level of approval, stability or relations.
 */
export const GOAL_PAY = 1;

/**
 * The goals that earn, as indexes in objectiveStatus order: the primary goals, or the bonus goals
 * where the mission has no primary one (an electoral Term, a Flashpoint's "Weather the storm"),
 * except the score goal: the score is the result itself, not a result you work for (balance
 * ruling 2.2). A mission whose only earning goals are score goals keeps them.
 */
export function earningGoals(world: WorldState): number[] {
  const o = world.objective;
  if (!o) return [];
  const p = o.primary.length;
  const n = p > 0 ? p : o.bonus.length;
  const all = Array.from({ length: n }, (_, i) => (p > 0 ? i : p + i));
  const conds = [...o.primary, ...o.bonus];
  const paying = all.filter((i) => conds[i]?.kind !== "SCORE_PAR");
  return paying.length > 0 ? paying : all;
}

/**
 * The goals won this month: earning goals unmet at the month's start and met at its end, not
 * paid before (a goal met at the start of the game counts only once lost and won back).
 */
export function goalsWon(
  world: WorldState,
  metAtStart: boolean[],
  statusAtEnd: ConditionStatus[],
): number[] {
  const paid = new Set(world.director.goalsPaid ?? []);
  return earningGoals(world).filter(
    (i) => !paid.has(i) && metAtStart[i] === false && statusAtEnd[i]?.met === true,
  );
}

/**
 * The goals that pay this month: a goal pays when it is still met two month-ends after the one it
 * was won at (balance ruling 2.3, the lever for the guided and mission-card ceilings: a goal held
 * one or two month-ends and lost again pays nothing). `director.goalsHeld` holds the goals won the
 * month before last and still met at last month's end; a goal lost before it pays can be won again.
 */
export function earnedCapital(
  world: WorldState,
  statusAtEnd: ConditionStatus[],
): Array<{ goal: number; label: string; amount: number }> {
  const paid = new Set(world.director.goalsPaid ?? []);
  return (world.director.goalsHeld ?? [])
    .filter((i) => !paid.has(i) && statusAtEnd[i]?.met === true)
    .map((i) => ({
      goal: i,
      label: statusAtEnd[i].short ?? statusAtEnd[i].label,
      amount: GOAL_PAY,
    }));
}

/** How many goals still pay +1: earning, not paid yet and not failed. */
export function goalsStillPaying(world: WorldState, status: ConditionStatus[]): number {
  return status.filter((s) => s.pays).length;
}
