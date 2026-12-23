/**
 * The advisors: what the staff recommend each month. The suggested orders (mission first, then
 * wars, then the home front), the cabinet pick and the mission pick for each crisis, the
 * suggested answer for each meeting, and the orders the staff queue on their own. Ported from
 * ui/src/lib/staff.ts so the desk, the map strip and the harness agree. Pure reads of the state:
 * foreign numbers come from the player's beliefs (buildPlayerView), never ground truth; memory of
 * last month comes from the turn report. No RNG.
 */
import { capitalBlock, orderRules, RELATIONS_MAX } from "./availability.js";
import { actionCostPC } from "./costs.js";
import { CRISIS_TEMPLATE_IDS } from "./crises.js";
import { TELEGRAPHS } from "./desk.js";
import { MEETING_SLOTS } from "./meetings.js";
import {
  actionEffects,
  actionImpact,
  againstMission,
  type Impact,
  type ImpactContext,
  impactContext,
  itemPrices,
  optionImpact,
} from "./missionImpact.js";
import { type ConditionStatus, type ObjectiveHelp, objectiveStatus } from "./objectives.js";
import { missionWarning, previewAction } from "./preview.js";
import { buildPlayerView } from "./systems/intelligence.js";
import type {
  Action,
  DecisionOption,
  Meeting,
  Objective,
  PendingDecision,
  WorldState,
} from "./types.js";

export type Advisor =
  | "Foreign Minister"
  | "Defense Minister"
  | "Interior Minister"
  | "Chief of Staff"
  | "Intelligence Chief"
  | "Finance Minister";

export interface Suggestion {
  who: Advisor;
  label: string;
  why: string;
  action: Action & { label: string };
}

export interface StaffOrder extends Suggestion {
  /** Odds of success 0-100 (null = certain), from the preview. */
  successChance: number | null;
}

export interface Advice {
  suggestions: Suggestion[];
  /** The cabinet's consensus per crisis (can hurt the mission on STATESMAN and STRONGMAN). */
  cabinetPicks: Record<string, string>;
  /** The option with the best mission score per crisis. */
  missionPicks: Record<string, string>;
  /** The staff's suggested answer per meeting they would attend in person. */
  meetingPicks: Record<string, string>;
  /** Meetings that go to a deputy when the player approves all. */
  deputies: string[];
  /**
   * The orders the staff propose this month, in order. The desk shows them as proposals that hold
   * no political capital until the player approves them (one by one or with Approve all, F-02-4);
   * the balance harness's staff policy plays Approve all, so it runs every one of them.
   */
  staffOrders: StaffOrder[];
  /**
   * What the desk may say about the mission pick per crisis: a clean "Best for your mission", an
   * honest "Best trade-off: helps X, costs Y" or "Least harm", and whether to offer a switch away
   * from the cabinet pick. Absent when no option is better for the mission than another.
   */
  missionNotes: Record<string, MissionNote>;
  /**
   * "Your call" (D-84): at most MAX_CALLS items a month that Accept all never decides, the crisis
   * whose answers differ for the mission and the mission move (orders that push a goal). Two named
   * advisers recommend different cards; none recommends a goal-hurting card when a safe one exists.
   */
  calls: YourCall[];
  /**
   * Everything Accept all recommended decides (the routine), in agenda order: crises that are not
   * calls (on their cabinet pick), meetings the staff attend, meetings sent to a deputy, and the
   * staff's upkeep orders. Its length is the n of "Accept all recommended (n)".
   */
  routine: RoutineItem[];
  /**
   * What Accept all adds when the setting "Let the Chief of Staff make my calls" is on: the Chief
   * of Staff's pick on each call (the mission card, else the calm one when the bank cannot pay),
   * and the mission move's first proposal when it still fits. Absent picks mean Skip / Hold.
   */
  chief: { decisions: Record<string, string>; orders: StaffOrder[] };
  /** Extra political capital per answer (D-84 R6, PUSH_PC): item id to option id to price. */
  prices: Record<string, Record<string, number>>;
  /** Political capital the staff leave for the calls (the dearest call card, 1 to 3). */
  reserve: number;
  /**
   * The month as the screen stages it (the month's rules S1): the big crisis, the mission move,
   * at most one more card that is new, and the folded stack of everything else (item ids; the
   * move is "mission-move"). No draw. Absent on payloads built before iteration 5.
   */
  sequence?: MonthSequence;
}

/** The month's short sequence (S1): at most three staged cards, then the stack. */
export interface MonthSequence {
  /** The big crisis (a crisis id), null when the month has none. */
  lead: string | null;
  /** "mission-move" when the engine proposes an order that pushes a goal, else null. */
  move: string | null;
  /** At most one more card that is new: a second crisis or a meeting id. */
  more: string | null;
  /** Everything else, folded: meeting ids, in agenda order. Never a crisis. */
  stack: string[];
}

export interface RoutineItem {
  kind: "crisis" | "meeting" | "deputy" | "order";
  /** Crisis or meeting id; for an order, its label. */
  id: string;
  optionId?: string;
  label: string;
}

/** One card on a call: a crisis answer, a proposed mission order, or Hold this month. */
export interface CallCard {
  /** Crisis: the option id. Mission move: "order:<n>" or "hold". */
  id: string;
  label: string;
  /** mission: serves a goal; calm: the steady answer; other: an unbacked answer; hold: no move. */
  side: "mission" | "calm" | "other" | "hold";
  /**
   * "Recommended by your <adviser>": who backs this card (empty when nobody does; two names when
   * the advisers agree on the only safe answer, R5).
   */
  advisers: Advisor[];
  /** The adviser's reason, one sentence (null when unbacked). */
  why: string | null;
  /** Goals moved, as short labels (missionImpact.ts). */
  helps: string[];
  hurts: string[];
  breaks: string[];
  bonusHelps: string[];
  bonusHurts: string[];
  /** Political capital the card takes in all, the price included. */
  pc: number;
  /** The part of pc that is the price of the mission side (PUSH_PC), 0 when unpriced. */
  price: number;
  /** Odds of success 0-100 for an order (null = certain or not an order). */
  successChance: number | null;
  /** Approval + stability + legitimacy the card moves directly (the home front, for trade). */
  home: number;
  /** The order a mission-move card queues. */
  action?: Action & { label: string };
  /** Shown unavailable before the press when the bank cannot pay (G1: reason and fix). */
  blocked: { reason: string; fix: string } | null;
}

export interface YourCall {
  /** The crisis id, or "mission-move". */
  id: string;
  kind: "crisis" | "move";
  title: string;
  cards: CallCard[];
  /** The card that serves the mission, and the calm one (Hold on the mission move). */
  missionCard: string;
  calmCard: string;
  /** What the Chief of Staff takes when the player lets them make the calls (null: Skip/Hold). */
  chiefPick: string | null;
  /** The Guide me line (R5): "For your mission: X. To keep things calm: Y." */
  guide: string;
  /** Skip with its cost (R7). Crisis: the engine default; move: Hold this month. */
  skip: {
    label: string;
    text: string;
    /** The answer the engine applies when the call is skipped (null on the mission move). */
    optionId: string | null;
    hurts: string[];
    breaks: string[];
    bonusHurts: string[];
  };
  /** How far apart the answers are for the mission (ranking only). */
  gap: number;
  /**
   * A real trade (D-84 criterion c): two cards where neither is at least as good as the other on
   * all of primary goals, bonus goals, capital, odds and the home front.
   */
  trade: boolean;
}

export interface MissionNote {
  optionId: string;
  kind: "best" | "tradeoff" | "least";
  /** The tag on the card: "Best for your mission", "Best trade-off: helps Front, costs Approval". */
  text: string;
  helps: string[];
  costs: string[];
  /** Offer "Switch to <option>" only when the cabinet pick hurts a goal the mission pick does not. */
  switchFrom: { cabinetId: string; goal: string; breaks: boolean } | null;
}

const STAT_NAMES: Record<string, string> = {
  approval: "Approval",
  stability: "Stability",
  legitimacy: "Legitimacy",
};
const INSURGENCY_ORDER = ["NONE", "UNREST", "REBELLION", "GUERILLA"];
/** At this mobilization the staff stop suggesting another call-up (it caps at 100 and costs stability). */
const MOBILIZE_CAP = 85;

/** Orders the staff never queue on their own. */
export const DANGEROUS = new Set([
  "DIPLOMACY_DECLARE_WAR",
  "DIPLOMACY_BREAK_ALLIANCE",
  "MILITARY_DEPLOY_BORDER",
  "MILITARY_AIRSTRIKE",
  "NUCLEAR_FUND_PROGRAM",
  "NUCLEAR_STRIKE",
  "INTEL_SUPPORT_REBELS",
  "INTEL_ASSASSINATE",
  "INTEL_COUP",
]);
/** Staff propose at most this many upkeep orders a month (D-84 R9: never a mission order)... */
export const STAFF_ORDERS = 3;
/**
 * ...and leave a reserve for the month's calls: the dearest card of an open call, at least
 * RESERVE_PC and at most RESERVE_MAX (D-84 R9).
 */
export const RESERVE_PC = 1;
export const RESERVE_MAX = 3;
/** At most this many "Your call" items a month (D-84): the mission crisis and the mission move. */
export const MAX_CALLS = 2;
/** The mission move shows at most this many proposals (plus Hold this month). */
export const MOVE_CARDS = 3;
/** Orders with worse odds than this (percent) are left for the player to decide. */
export const MIN_ODDS = 35;
/**
 * Below this relation a goodwill call is a lost cause (QA3R-1b): the staff do not pitch courting
 * a country at -85 or worse unless a mission needs it.
 */
export const COURT_FLOOR = -85;
/** The same court (type + target) at most twice in six months unless a mission needs it. */
export const COURT_REPEAT_MAX = 2;
/**
 * F-04-9: a met relation goal this close to the cap (RELATIONS_MAX) is not courted to keep the
 * margin (Priya, Court United Kingdom at 94: refused at Execute after a same-month answer).
 */
export const COURT_CAP_MARGIN = 5;

const nameOf = (world: WorldState, id: string) =>
  world.countries.find((c) => c.id === id)?.name ?? id;
const me = (world: WorldState) => world.countries.find((c) => c.id === world.playerCountryId);

// ----------------------------------------------------------------------------
// Suggestions
// ----------------------------------------------------------------------------

export function computeSuggestions(world: WorldState, limit = 5): Suggestion[] {
  const player = me(world);
  if (!player) return [];
  const view = buildPlayerView(world);
  const others = view.filter((v) => !v.isPlayer);
  const out: Array<Suggestion & { p: number }> = [];
  const rel = (id: string) => Math.round(player.relations[id] ?? 0);
  const report = world.turnReport;
  const lastOrders = report?.orders ?? [];
  const lastAddress = lastOrders.some((o) => o.ok && o.type === "DOMESTIC_PROPAGANDA");
  const name = (id: string) => nameOf(world, id);
  // Courting stalled: we courted them last month and their view of us did not rise
  const courtStalled = (id: string) => {
    const courted = lastOrders.some(
      (o) => o.ok && o.type === "DIPLOMACY_IMPROVE_RELATIONS" && o.target === id,
    );
    if (!courted) return false;
    const moved = (report?.relations ?? []).find((r) => r.id === id);
    return !moved || moved.after <= moved.before;
  };
  // Stance check (F-02-8): no courting the enemy's camp. A state allied with an enemy (Belarus
  // for Ukraine) is not a partner the Foreign Minister would pitch. An enemy is a country we are
  // at war with, a historical rival or one we hold below -40, so the stance survives a ceasefire
  // (QA3R-1c: Court Belarus came back after the Ukraine war ended).
  const rivals = new Set(player.history?.historicalRivals ?? []);
  const isEnemy = (id: string) =>
    player.atWarWith.includes(id) || rivals.has(id) || (player.relations[id] ?? 0) < -40;
  const enemyCamp = (id: string) => {
    const c = world.countries.find((x) => x.id === id);
    return (
      !!c &&
      (c.alliances.some((a) => a !== player.id && isEnemy(a)) ||
        c.atWarWith.some((a) => player.alliances.includes(a)))
    );
  };
  // Courted (type + target) this many times in the last six months, this month's report included
  const courtedRecently = (id: string) =>
    targetTurns(world, "DIPLOMACY_IMPROVE_RELATIONS", id).filter((t) => t >= world.turn - 5).length;
  // A court the staff may pitch without a mission behind it (QA3R-1b): not a lost cause, not the
  // same country again and again
  const courtable = (id: string, theirView: number) =>
    rel(id) > COURT_FLOOR &&
    theirView > COURT_FLOOR &&
    courtedRecently(id) < COURT_REPEAT_MAX &&
    !courtStalled(id) &&
    !enemyCamp(id);
  const court = (id: string, p: number, why: string): Suggestion & { p: number } => ({
    p,
    who: "Foreign Minister",
    label: `Court ${name(id)}`,
    why,
    action: {
      type: "DIPLOMACY_IMPROVE_RELATIONS",
      label: `Court ${name(id)}`,
      targetCountryId: id,
    },
  });
  const reform = { type: "DOMESTIC_REFORM" as const, label: "Reform program" };
  const address = { type: "DOMESTIC_PROPAGANDA" as const, label: "National address" };
  const ceasefire = (id: string) => ({
    type: "DIPLOMACY_PROPOSE_CEASEFIRE" as const,
    label: `Propose ceasefire to ${name(id)}`,
    targetCountryId: id,
  });

  // 0. After our own nuclear strike, everyone at the table says the same thing: end it
  const nukeShock = [...(world.director.shocks ?? [])]
    .reverse()
    .find((x) => x.kind === "NUCLEAR_STRIKE" && x.by === player.id && world.turn - x.turn <= 6);
  if (nukeShock?.target && player.atWarWith.includes(nukeShock.target)) {
    out.push({
      p: 1000,
      who: "Foreign Minister",
      label: `Propose ceasefire to ${name(nukeShock.target)}`,
      why: `After the strike, ${name(nukeShock.target)} cannot hold out and the world is watching. End it now, on our terms.`,
      action: ceasefire(nukeShock.target),
    });
  }

  // 1. The mission comes first: protect every objective condition that is unmet or slipping
  const goals = [
    ...(world.objective?.primary ?? []).map((c) => ({ c, bonus: false })),
    ...(world.objective?.bonus ?? []).map((c) => ({ c, bonus: true })),
  ];
  for (const { c, bonus } of goals) {
    const boost = bonus ? -8 : 0;
    if (c.kind === "RELATION_MIN" && c.targetId && !player.atWarWith.includes(c.targetId)) {
      const need = c.min ?? 0;
      const now = rel(c.targetId);
      // A bonus goal is optional: no court the staff repeat month after month (QA3R-1b).
      // F-04-9: a met goal within reach of the cap is not courted to "keep the margin": a
      // same-month answer can lift the view past it and the court is then refused
      const nearCap = now >= need && now >= RELATIONS_MAX - COURT_CAP_MARGIN;
      if (
        now < need + 10 &&
        !nearCap &&
        !(bonus && courtedRecently(c.targetId) >= COURT_REPEAT_MAX)
      ) {
        const gap =
          now < need ? `needs ${need}+, now ${now}` : `needs ${need}+, now ${now}: keep the margin`;
        out.push(
          court(
            c.targetId,
            (now < need ? 96 : 88) + boost,
            `Mission: ${name(c.targetId)} ${gap}.${courtStalled(c.targetId) ? " Last month did not move them; keep at it and avoid crisis options that anger them." : ""}`,
          ),
        );
      }
    } else if (c.kind === "STAT_MIN" && c.stat) {
      const need = c.min ?? 50;
      const now = Math.round(player[c.stat] ?? 0);
      if (now < need + 8) {
        const statName = STAT_NAMES[c.stat] ?? c.stat;
        const fell = trendNote(world, c.stat);
        if (c.stat === "approval" && !lastAddress)
          out.push({
            p: (now < need ? 94 : 86) + boost,
            who: "Chief of Staff",
            label: "National address",
            why: `Mission: approval needs ${need}%+, now ${now}%.${fell}`,
            action: address,
          });
        else
          out.push({
            p: (now < need ? 93 : 85) + boost,
            who: "Interior Minister",
            label: "Reform program",
            why: `Mission: ${statName.toLowerCase()} needs ${need}%+, now ${now}%.${fell}`,
            action: reform,
          });
      }
    } else if (c.kind === "WAR_ENDED" && c.targetId) {
      const at = c.targetId;
      if (
        at !== player.id &&
        world.wars.some((w) => [w.attackerId, w.defenderId].includes(at)) &&
        !player.atWarWith.includes(at)
      )
        out.push({
          p: 92 + boost,
          who: "Foreign Minister",
          label: `Mediate peace for ${name(at)}`,
          why: "Mission: this war must end. Every round of talks wears both sides down.",
          action: {
            type: "DIPLOMACY_MEDIATE",
            label: `Mediate peace for ${name(at)}`,
            targetCountryId: at,
          },
        });
    } else if (c.kind === "NO_WAR_WITH" && c.targetId && !player.atWarWith.includes(c.targetId)) {
      const now = rel(c.targetId);
      const v = others.find((o) => o.id === c.targetId);
      if (
        now < -40 &&
        rel(c.targetId) > COURT_FLOOR &&
        (v?.relationWithPlayer ?? now) > COURT_FLOOR &&
        courtedRecently(c.targetId) < COURT_REPEAT_MAX &&
        !courtStalled(c.targetId)
      )
        out.push(
          court(
            c.targetId,
            70 + boost,
            `Mission: no war with ${name(c.targetId)}. Relations ${now}; lower the temperature.`,
          ),
        );
    } else if (c.kind === "NO_NUCLEAR" && c.targetId) {
      const v = others.find((o) => o.id === c.targetId);
      const est = v?.nuclearProgress?.estimate ?? 0;
      if (v && v.nuclearStatus === "DEVELOPING")
        out.push(
          est > 55
            ? {
                p: 89 + boost,
                who: "Intelligence Chief",
                label: `Sabotage ${v.name}`,
                why: `Mission: ${v.name} must not test. Their program may be ~${Math.round(est)}% along.`,
                action: {
                  type: "INTEL_SABOTAGE",
                  label: `Sabotage ${v.name}`,
                  targetCountryId: v.id,
                },
              }
            : {
                p: 74 + boost,
                who: "Intelligence Chief",
                label: `Spy on ${v.name}`,
                why: `Mission: watch ${v.name}'s program (~${Math.round(est)}% by our estimate).`,
                action: { type: "INTEL_GATHER", label: `Spy on ${v.name}`, targetCountryId: v.id },
              },
        );
    } else if (c.kind === "SCORE_PAR" && !bonus) {
      // The score drifts toward what the situation deserves: lift its weakest part, early
      const need = c.min ?? world.objective?.par ?? 100;
      const now = world.score.total;
      if (now < need + 6) {
        const gap =
          now < need ? `needs ${need}+, now ${now}` : `needs ${need}+, now ${now}: keep the margin`;
        const parts = (["approval", "prestige", "security", "economic"] as const).map((k) => ({
          k,
          v: world.score[k],
        }));
        const weakest = parts.sort((a, b) => a.v - b.v)[0].k;
        const p = now < need ? 91 : 84;
        if (weakest === "approval" && !lastAddress)
          out.push({
            p,
            who: "Chief of Staff",
            label: "National address",
            why: `Mission: score ${gap}. Approval is its weakest part.`,
            action: address,
          });
        else if (weakest === "prestige") {
          const partner = [...others]
            .filter(
              (v) =>
                !player.atWarWith.includes(v.id) &&
                !(player.history?.historicalRivals ?? []).includes(v.id) &&
                rel(v.id) > -30 &&
                rel(v.id) < 70 &&
                courtable(v.id, v.relationWithPlayer),
            )
            .sort((a, b) => b.relationWithPlayer - a.relationWithPlayer)[0];
          if (partner)
            out.push(
              court(partner.id, p, `Mission: score ${gap}. World standing is its weakest part.`),
            );
        } else
          out.push({
            p,
            who: "Interior Minister",
            label: "Reform program",
            why: `Mission: score ${gap}. A stronger, steadier country lifts it.`,
            action: reform,
          });
      }
    } else if (c.kind === "INSURGENCY_MAX") {
      if (
        INSURGENCY_ORDER.indexOf(player.insurgencyLevel) >=
        INSURGENCY_ORDER.indexOf(c.level ?? "UNREST")
      )
        out.push({
          p: 90 + boost,
          who: "Interior Minister",
          label: "Soft policing",
          why: `Mission: insurgency must stay at ${(c.level ?? "UNREST").toLowerCase()} or below.`,
          action: {
            type: "DOMESTIC_POLICING",
            label: "Soft policing",
            params: { tactic: "SOFT" },
          },
        });
    }
  }

  // 2. Wars we are in
  for (const enemy of player.atWarWith) {
    const war = world.wars.find(
      (w) =>
        [w.attackerId, w.defenderId].includes(enemy) &&
        [w.attackerId, w.defenderId].includes(player.id),
    );
    const mine = war ? (war.attackerId === player.id ? war.frontline : 100 - war.frontline) : 50;
    // Already (nearly) fully mobilized: another call-up adds nothing and still costs stability
    if (mine >= 50 && player.mobilizationLevel >= MOBILIZE_CAP) continue;
    out.push(
      mine < 50
        ? {
            p: 95,
            who: "Foreign Minister",
            label: `Propose ceasefire to ${name(enemy)}`,
            why:
              mine <= 35
                ? `The front is at ${Math.round(mine)} from our side. Their terms will sting, but far less than a defeat.`
                : `The front is at ${Math.round(mine)} from our side and going badly. Stop the bleeding.`,
            action: ceasefire(enemy),
          }
        : {
            p: 70,
            who: "Defense Minister",
            label: "Mobilize forces",
            why: `The front is at ${Math.round(mine)} from our side. We hold the initiative; press it.`,
            action: { type: "MILITARY_MOBILIZE", label: "Mobilize forces" },
          },
    );
  }

  // 3. The home front and general statecraft
  if (player.stability < 50 || player.legitimacy < 45)
    out.push({
      p: 84,
      who: "Interior Minister",
      label: "Reform program",
      why: `Stability ${Math.round(player.stability)}%: the state needs shoring up. Reform takes months to pay off; start now.`,
      action: reform,
    });
  if (player.approval < 55 && !lastAddress)
    out.push({
      p: 75,
      who: "Chief of Staff",
      label: "National address",
      why: `Approval ${Math.round(player.approval)}%. Speak to the nation (works less if repeated).`,
      action: address,
    });
  const missionIds = new Set(goals.map(({ c }) => c.targetId).filter(Boolean));
  const worst = [...others]
    .filter(
      (v) =>
        !player.atWarWith.includes(v.id) &&
        !missionIds.has(v.id) &&
        courtable(v.id, v.relationWithPlayer),
    )
    .sort((a, b) => a.relationWithPlayer - b.relationWithPlayer)[0];
  if (worst && worst.relationWithPlayer < -20)
    out.push(
      court(
        worst.id,
        world.objective ? 40 : 60,
        `Relations ${Math.round(worst.relationWithPlayer)}. Lower the temperature before it boils over.`,
      ),
    );
  const friend = [...others]
    .filter((v) => v.relationWithPlayer > 45 && !player.alliances.includes(v.id))
    .sort((a, b) => b.relationWithPlayer - a.relationWithPlayer)[0];
  if (friend)
    out.push({
      p: 45,
      who: "Foreign Minister",
      label: `Offer pact to ${friend.name}`,
      why: `They like us (view ${Math.round(friend.relationWithPlayer)}). A defense pact deters our rivals.`,
      action: {
        type: "DIPLOMACY_PROPOSE_ALLIANCE",
        label: `Offer defense pact to ${friend.name}`,
        targetCountryId: friend.id,
      },
    });
  const nuke = others.find(
    (v) =>
      v.nuclearStatus === "DEVELOPING" &&
      (v.nuclearProgress?.estimate ?? 0) > 35 &&
      v.relationWithPlayer < -20,
  );
  if (nuke)
    out.push({
      p: 80,
      who: "Intelligence Chief",
      label: `Spy on ${nuke.name}`,
      why: `Their program may be ~${Math.round(nuke.nuclearProgress?.estimate ?? 0)}% along. We need certainty.`,
      action: { type: "INTEL_GATHER", label: `Spy on ${nuke.name}`, targetCountryId: nuke.id },
    });
  if (player.insurgencyLevel === "REBELLION" || player.insurgencyLevel === "GUERILLA")
    out.push({
      p: 78,
      who: "Interior Minister",
      label: "Soft policing",
      why: `Insurgency at ${player.insurgencyLevel.toLowerCase()}. Win hearts, not just streets: slow, but no backlash.`,
      action: { type: "DOMESTIC_POLICING", label: "Soft policing", params: { tactic: "SOFT" } },
    });
  const meddled = (report?.causes ?? []).some((c) => c.startsWith("Foreign covert"));
  const shielded = world.turn <= (world.director.counterIntelUntil ?? -1);
  if (meddled && !shielded)
    out.push({
      p: 92,
      who: "Intelligence Chief",
      label: "Hunt foreign spies",
      why: "Foreign agents were active last month. A spy hunt foils most of their operations for 3 months.",
      action: { type: "INTEL_COUNTER_INTEL", label: "Hunt foreign spies" },
    });
  if (out.length < 3 && !shielded)
    out.push({
      p: 10,
      who: "Intelligence Chief",
      label: "Hunt foreign spies",
      why: "Rivals are always probing. A spy hunt shields us for 3 months.",
      action: { type: "INTEL_COUNTER_INTEL", label: "Hunt foreign spies" },
    });
  // One suggestion per order: keep the highest-priority reason. F-04-9: never an order the
  // engine would refuse (a pact across the bloc line, a court at the cap), the same rule as Execute
  const seen = new Set<string>();
  return out
    .sort((a, b) => b.p - a.p)
    .filter((s) => {
      if (seen.has(s.label)) return false;
      if (s.action && orderRules(world, s.action as Action)) return false;
      seen.add(s.label);
      return true;
    })
    .slice(0, limit)
    .map(({ p: _p, ...s }) => s);
}

/** " It fell 4 last month." when a stat dropped by 2 or more. */
function trendNote(world: WorldState, stat: string): string {
  const d = world.turnReport?.deltas?.[stat];
  if (!d) return "";
  const moved = Math.round(d.after - d.before);
  return moved <= -2 ? ` It fell ${-moved} last month.` : "";
}

// ----------------------------------------------------------------------------
// Crises: cabinet pick and mission pick
// ----------------------------------------------------------------------------

/** Good effects minus bad ones, weighted by size: how the effects read at a glance (ui format.ts). */
export function netScore(o: DecisionOption): number {
  let s = 0;
  const size = (v: number, scale = 1) => {
    const a = Math.abs(v) / scale;
    return a >= 9 ? 3 : a >= 4 ? 2 : 1;
  };
  const push = (v: number, scale = 1, goodWhenUp = true) => {
    if (!v) return;
    s += (v > 0 === goodWhenUp ? 1 : -1) * size(v, scale);
  };
  const e = o.effects;
  push(e.approval ?? 0);
  push(e.stability ?? 0);
  push(e.legitimacy ?? 0);
  push((e.gdp ?? 0) * 6 + (e.growth ?? 0) * 12);
  push(e.relationsAllies ?? 0, 0.7);
  for (const [k, v] of Object.entries(e)) {
    if (k.startsWith("relations:")) push(v, 1.4);
    if (k.startsWith("ceasefire:")) s += 3;
    if (!k.startsWith("hot:") || !v) continue;
    const what = k.split(":")[2];
    if (what === "war") s += v > 0 ? -3 : 3;
    else if (what === "violence" || what === "humanitarian") push(v, 1.5, false);
    else if (what === "aid") push(v, 2.5);
    else if (what === "governance" || what === "control") push(v, 1.5);
  }
  if (e.relationsRivals) push(e.relationsRivals, 0.7);
  if (e.mobilization) push(e.mobilization, 3);
  if (e.intel) push(e.intel, 3);
  if (e.pc) push(e.pc, 0.4);
  if (e.coupShield) s += 2;
  if (o.tensionDelta) push(o.tensionDelta, 0.8, false);
  for (const a of o.actions) {
    if (a.type === "DIPLOMACY_DECLARE_WAR") s -= 3;
    if (a.type === "MILITARY_AIRSTRIKE") s -= 2;
  }
  if (o.followUp) s -= 1;
  return s;
}

const backers = (o: DecisionOption) => o.backedBy?.length ?? 0;

/** What an answer takes from the bank: its own capital cost plus its D-84 price. */
export function answerCost(o: DecisionOption, prices: Record<string, number> = {}): number {
  return Math.max(0, -(o.effects.pc ?? 0)) + (prices[o.id] ?? 0);
}

const affordablePool = (
  d: PendingDecision,
  pcAvailable: number,
  prices: Record<string, number> = {},
) => {
  const ok = d.options.filter((o) => answerCost(o, prices) <= Math.max(0, pcAvailable));
  return ok.length ? ok : d.options;
};

/** Hurts or breaks a goal, primary or bonus (the D-72 test: no recommendation does this). */
const hurtsGoal = (i: Impact) => againstMission(i, true);

/**
 * The cabinet pick, the recommended answer on routine things (D-72, D-84 R3, every difficulty):
 * best for the country (net effect) among the affordable answers that hurt no goal and start no
 * war; ties go to the answer more advisors back, then not the "do nothing" default, then the
 * cheaper one. When every answer hurts a goal it is the least harm.
 */
export function cabinetPick(
  world: WorldState,
  d: PendingDecision,
  pcAvailable = 99,
  ctx: ImpactContext | null = impactContext(world),
  prices: Record<string, number> = itemPrices(world, d, ctx),
): DecisionOption {
  const pool = affordablePool(d, pcAvailable, prices);
  const impact = new Map(pool.map((o) => [o.id, optionImpact(world, o, ctx)]));
  const safe = pool.filter(
    (o) =>
      !hurtsGoal(impact.get(o.id) as Impact) &&
      !o.actions.some((a) => a.type === "DIPLOMACY_DECLARE_WAR"),
  );
  const harm = (o: DecisionOption) => (safe.length ? 0 : (impact.get(o.id) as Impact).score);
  return [...(safe.length ? safe : pool)].sort(
    (a, b) =>
      harm(b) - harm(a) ||
      netScore(b) - netScore(a) ||
      backers(b) - backers(a) ||
      Number(a.id === d.defaultOptionId) - Number(b.id === d.defaultOptionId) ||
      answerCost(a, prices) - answerCost(b, prices),
  )[0];
}

/** Net effect on the primary goals only: +3 per goal helped, -4 per goal hurt, -20 per goal broken. */
export function primaryScore(impact: Impact): number {
  return 3 * impact.helps.length - 4 * impact.hurts.length - 20 * impact.breaks.length;
}

/** Net effect on the bonus goals (the tie-break after the primary goals). */
function bonusScore(impact: Impact): number {
  return impact.score - primaryScore(impact);
}

/**
 * The mission pick: the affordable option with the best net effect on the primary goals, then on
 * the bonus goals; ties by net effect, then the cabinet's own pick.
 */
export function missionPick(
  world: WorldState,
  d: PendingDecision,
  pcAvailable = 99,
  ctx: ImpactContext | null = impactContext(world),
  prices: Record<string, number> = itemPrices(world, d, ctx),
): DecisionOption {
  const pool = affordablePool(d, pcAvailable, prices);
  const cabinet = cabinetPick(world, d, pcAvailable, ctx, prices);
  const impact = new Map(pool.map((o) => [o.id, optionImpact(world, o, ctx)]));
  const p = (o: DecisionOption) => primaryScore(impact.get(o.id) as Impact);
  const b = (o: DecisionOption) => bonusScore(impact.get(o.id) as Impact);
  return [...pool].sort(
    (x, y) =>
      p(y) - p(x) ||
      b(y) - b(x) ||
      netScore(y) - netScore(x) ||
      Number(y.id === cabinet.id) - Number(x.id === cabinet.id),
  )[0];
}

const listWords = (xs: string[]) =>
  xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

/**
 * What the desk may honestly say about the mission pick. "Best for your mission" only when the
 * pick hurts no primary goal; a pick that helps one goal and costs another is a named trade-off;
 * one that only costs less than the rest is the least harm. No note when every option is equal on
 * the mission. The switch offer names a goal the cabinet pick hurts and the mission pick does not.
 */
export function missionNote(
  world: WorldState,
  d: PendingDecision,
  pcAvailable = 99,
  ctx: ImpactContext | null = impactContext(world),
  cabinet: DecisionOption = cabinetPick(world, d, pcAvailable, ctx),
  prices: Record<string, number> = itemPrices(world, d, ctx),
): MissionNote | null {
  const pool = affordablePool(d, pcAvailable, prices);
  const pick = missionPick(world, d, pcAvailable, ctx, prices);
  const impactOf = (o: DecisionOption) => optionImpact(world, o, ctx);
  const mine = impactOf(pick);
  const scores = pool.map((o) => primaryScore(impactOf(o)) * 100 + bonusScore(impactOf(o)));
  const best = primaryScore(mine) * 100 + bonusScore(mine);
  if (scores.every((s) => s === best)) return null; // nothing to choose between on the mission
  const costs = [...mine.breaks, ...mine.hurts];
  const helps = mine.helps.length ? mine.helps : mine.bonusHelps;
  const kind: MissionNote["kind"] = costs.length ? (helps.length ? "tradeoff" : "least") : "best";
  const text =
    kind === "best"
      ? "Best for your mission"
      : kind === "tradeoff"
        ? `Best trade-off: helps ${listWords(helps)}, costs ${listWords(costs)}`
        : `Least harm to your mission (costs ${listWords(costs)})`;
  let switchFrom: MissionNote["switchFrom"] = null;
  if (cabinet.id !== pick.id) {
    const cab = impactOf(cabinet);
    const pickHarms = new Set(costs);
    const goal = [...cab.breaks, ...cab.hurts].find((g) => !pickHarms.has(g));
    if (goal && primaryScore(mine) > primaryScore(cab))
      switchFrom = { cabinetId: cabinet.id, goal, breaks: cab.breaks.includes(goal) };
  }
  return { optionId: pick.id, kind, text, helps, costs, switchFrom };
}

// ----------------------------------------------------------------------------
// Meetings
// ----------------------------------------------------------------------------

/** The answer the staff suggest for a meeting (never the deputy; free answers first). */
export function meetingSuggestion(m: Meeting): DecisionOption | undefined {
  const pool = m.options.filter((o) => o.id !== m.defaultOptionId);
  return [...pool].sort(
    (a, b) =>
      Number((b.effects.pc ?? 0) >= 0) - Number((a.effects.pc ?? 0) >= 0) ||
      netScore(b) - netScore(a),
  )[0];
}

const KIND_RANK: Record<Meeting["kind"], number> = { VISIT: 0, CALL: 1, STAFF: 2, PRESS: 3 };

/** Which meetings to attend in person first: emergencies, mission countries, then visits, calls, staff, press. */
export function meetingPriority(
  agenda: Meeting[],
  objective: Objective | null | undefined,
): Meeting[] {
  const missionIds = new Set(
    [...(objective?.primary ?? []), ...(objective?.bonus ?? [])]
      .map((c) => c.targetId)
      .filter(Boolean),
  );
  const rank = (m: Meeting) => {
    const s = meetingSuggestion(m);
    return (
      (m.urgency === "URGENT" || m.urgency === "EXISTENTIAL" ? -20 : 0) +
      (m.withCountry && missionIds.has(m.withCountry) ? -10 : 0) +
      KIND_RANK[m.kind] -
      (s ? netScore(s) / 10 : 0)
    );
  };
  return [...agenda].sort((a, b) => rank(a) - rank(b));
}

/** The meetings the staff would attend (within the slots and the capital), the rest to deputies. */
export function meetingPlan(
  world: WorldState,
  pcAvailable: number,
): { picks: Record<string, string>; deputies: string[] } {
  const picks: Record<string, string> = {};
  let free = MEETING_SLOTS;
  let pc = Math.max(0, pcAvailable);
  const ctx = impactContext(world);
  for (const m of meetingPriority(world.agenda ?? [], world.objective)) {
    if (free <= 0) break;
    const o = meetingSuggestion(m);
    if (!o) continue;
    const cost = answerCost(o, itemPrices(world, m, ctx));
    if (cost > 0 && cost > pc) continue;
    pc -= cost;
    picks[m.id] = o.id;
    free--;
  }
  const deputies = (world.agenda ?? [])
    .filter((m) => !picks[m.id] && m.defaultOptionId)
    .map((m) => m.id);
  return { picks, deputies };
}

// ----------------------------------------------------------------------------
// Staff orders
// ----------------------------------------------------------------------------

/** Months (turns) in which the player carried out an order of this type, recent first. */
function orderTurns(world: WorldState, type: string): number[] {
  const turns = new Set((world.director.ledger[type] ?? []).map((e) => e.turn));
  const report = world.turnReport;
  if (report?.orders.some((o) => o.type === type)) turns.add(report.turn);
  return [...turns].sort((a, b) => b - a);
}

/** Months in which the player carried out this order type on this target, recent first. */
function targetTurns(world: WorldState, type: string, target: string): number[] {
  const turns = new Set(
    (world.director.ledger[type] ?? []).filter((e) => e.target === target).map((e) => e.turn),
  );
  const report = world.turnReport;
  if (report?.orders.some((o) => o.type === type && o.target === target)) turns.add(report.turn);
  return [...turns].sort((a, b) => b - a);
}

/**
 * Staff variety: never the same order type two months running, nor more than twice in any four
 * months (design-month 5.2).
 */
export function staffMayRepeat(world: WorldState, type: string): boolean {
  const turns = orderTurns(world, type);
  if (turns.includes(world.turn - 1)) return false;
  return turns.filter((t) => t >= world.turn - 3).length < 2;
}

/** How many times this order type ran in the last six months (for "3rd in 6 months"). */
export function recentUses(world: WorldState, type: string): number {
  return orderTurns(world, type).filter((t) => t >= world.turn - 6).length;
}

/** Does this order push the mission (a primary goal; in Term and Legacy a bonus goal too)? D-84 R1 b. */
export function isMissionOrder(
  world: WorldState,
  action: Action,
  ctx: ImpactContext | null = impactContext(world),
): boolean {
  const i = actionImpact(world, action, ctx);
  return i.helps.length > 0 || (world.mode !== "FLASHPOINT" && i.bonusHelps.length > 0);
}

/**
 * The orders the staff propose (upkeep, D-84 R9): the top suggestions that are safe (not
 * dangerous, no mission warning, decent odds), varied, never a mission order (those are the
 * player's mission move), affordable after the routine picks and leaving `reserve` for the
 * month's calls. They run only once approved (Accept all approves every one that still fits, as
 * the harness does).
 */
export function staffOrders(
  world: WorldState,
  pcAvailable: number,
  suggestions?: Suggestion[],
  reserve = RESERVE_PC,
): StaffOrder[] {
  const out: StaffOrder[] = [];
  const lastLabels = new Set((world.turnReport?.orders ?? []).map((o) => o.label));
  const ctx = impactContext(world);
  let pc = pcAvailable;
  for (const s of suggestions ?? computeSuggestions(world)) {
    if (out.length >= STAFF_ORDERS) break;
    if (DANGEROUS.has(s.action.type)) continue;
    if (isMissionOrder(world, s.action, ctx)) continue;
    if (
      out.some(
        (o) =>
          o.action.type === s.action.type && o.action.targetCountryId === s.action.targetCountryId,
      )
    )
      continue;
    if (lastLabels.has(s.action.label) || !staffMayRepeat(world, s.action.type)) continue;
    const cost = actionCostPC(s.action);
    if (cost > pc - reserve) continue;
    const preview = previewAction(world, s.action);
    if (preview.blocked || preview.missionWarning) continue;
    if (preview.successChance !== null && preview.successChance < MIN_ODDS) continue;
    out.push({ ...s, successChance: preview.successChance });
    pc -= cost;
  }
  return out;
}

// ----------------------------------------------------------------------------
// The month's advice and the goal line
// ----------------------------------------------------------------------------

// ----------------------------------------------------------------------------
// Your call (D-84): the month's decisions Accept all leaves to the player
// ----------------------------------------------------------------------------

const ROLE_NAMES: Record<string, Advisor> = {
  FOREIGN_MINISTER: "Foreign Minister",
  DEFENSE_MINISTER: "Defense Minister",
  FINANCE_MINISTER: "Finance Minister",
  INTELLIGENCE_CHIEF: "Intelligence Chief",
  DOMESTIC_ADVISOR: "Interior Minister",
  CHIEF_OF_STAFF: "Chief of Staff",
};
/** The minister whose domain a goal is (R4: the mission card's backer when the data names none). */
const DOMAIN: Partial<Record<string, Advisor>> = {
  RELATION_MIN: "Foreign Minister",
  WAR_ENDED: "Foreign Minister",
  NO_WAR_WITH: "Foreign Minister",
  NOT_COLLAPSED: "Foreign Minister",
  WAR_RESULT: "Defense Minister",
  NO_NUCLEAR: "Intelligence Chief",
};

/** Mission value of an impact: primary goals first, bonus goals as the tie-break. */
const missionValue = (i: Impact) => primaryScore(i) * 100 + bonusScore(i);

/** Crises the engine raises from what happened (not drawn by the director). */
const RAISED = new Set(["pact_offer", "foreign_interference"]);

/**
 * A crisis's class in the order of the month's sequence (month rules 2.1), 0 first: a telegraphed
 * threat to your office, an authored crisis (a flashpoint's or the opening), a follow-up of your
 * own earlier answer, a crisis the engine raised, a drawn crisis.
 */
export function crisisClass(world: WorldState, d: PendingDecision): number {
  if (TELEGRAPHS.has(d.templateId)) return 0;
  if (!CRISIS_TEMPLATE_IDS.includes(d.templateId)) return 1;
  if ((world.turnReport?.followUpsResolved ?? []).some((f) => f.templateId === d.templateId))
    return 2;
  if (RAISED.has(d.templateId)) return 3;
  return 4;
}

/** Crises in the order of 2.1: by class, then the larger gap between answers for the mission. */
export function crisisOrder(
  world: WorldState,
  decisions: PendingDecision[],
  ctx: ImpactContext | null = impactContext(world),
): PendingDecision[] {
  const gap = new Map(decisions.map((d) => [d.id, crisisCall(world, d, ctx)?.gap ?? 0]));
  return decisions
    .map((d, i) => ({ d, i, c: crisisClass(world, d) }))
    .sort((a, b) => a.c - b.c || (gap.get(b.d.id) ?? 0) - (gap.get(a.d.id) ?? 0) || a.i - b.i)
    .map((x) => x.d);
}
const helpsNone = (i: Impact) => i.helps.length + i.bonusHelps.length === 0;

function domainAdviser(ctx: ImpactContext | null, i: Impact): Advisor {
  const link =
    i.links.find((l) => l.effect === "helps" && !l.bonus) ??
    i.links.find((l) => l.effect === "helps");
  const kind = link && ctx ? ctx.conditions[link.index]?.cond.kind : undefined;
  return (kind && DOMAIN[kind]) || "Interior Minister";
}

/** Two different named advisers: the mission card's backer, then the calm card's (R4). */
function adviserPair(
  ctx: ImpactContext | null,
  mission: DecisionOption,
  missionImpact: Impact,
  calm: DecisionOption,
): [Advisor, Advisor] {
  const named = (o: DecisionOption) =>
    (o.backedBy ?? []).map((r) => ROLE_NAMES[r]).filter((a): a is Advisor => !!a);
  const m = named(mission).find((a) => a !== "Chief of Staff") ?? domainAdviser(ctx, missionImpact);
  const c =
    named(calm).find((a) => a !== m) ??
    (m !== "Chief of Staff" ? "Chief of Staff" : "Interior Minister");
  return [m, c];
}

const goalsOf = (i: Impact) => ({
  helps: i.helps,
  hurts: i.hurts,
  breaks: i.breaks,
  bonusHelps: i.bonusHelps,
  bonusHurts: i.bonusHurts,
});

const homeOf = (e: Record<string, number>) =>
  (e.approval ?? 0) + (e.stability ?? 0) + (e.legitimacy ?? 0);

/** D-84 criterion c: some pair of cards where neither is at least as good as the other. */
export function isTrade(cards: CallCard[]): boolean {
  const v = (c: CallCard) => [
    3 * c.helps.length - 4 * c.hurts.length - 20 * c.breaks.length,
    c.bonusHelps.length - c.bonusHurts.length,
    -c.pc,
    c.successChance ?? 100,
    c.home,
  ];
  const atLeast = (a: number[], b: number[]) => a.every((x, i) => x >= b[i]);
  return cards.some((a, i) =>
    cards.slice(i + 1).some((b) => !atLeast(v(a), v(b)) && !atLeast(v(b), v(a))),
  );
}

/** The order cards' NO_CAPITAL copy (availability.ts capitalBlock, F-04-1), as a call card's block. */
const blockedBy = (world: WorldState, pc: number, bank: number): CallCard["blocked"] => {
  const short = capitalBlock(world, pc, bank);
  return short ? { reason: short.reason, fix: short.fix ?? "" } : null;
};

/**
 * A crisis as a call (R1 a): its answers differ for the mission. The mission card is the answer
 * best for the goals among those that hurt no goal (D-72: no adviser backs a goal-hurting answer
 * when a safe one exists); the calm card the other safe answer best for the country, one that
 * helps no goal first. When only one answer is safe, both advisers back it (R5: "Your advisers
 * agree"); when none is safe, the call is the least harm against the steadier answer among the
 * answers that break no primary goal (all answers only when every one breaks a goal). Null when
 * every answer is the same for the mission (routine).
 */
export function crisisCall(
  world: WorldState,
  d: PendingDecision,
  ctx: ImpactContext | null = impactContext(world),
  prices: Record<string, number> = itemPrices(world, d, ctx),
  bank = world.politicalCapital,
): YourCall | null {
  const opts = d.options.map((o) => ({ o, i: optionImpact(world, o, ctx) }));
  const values = opts.map((x) => missionValue(x.i));
  if (new Set(values).size < 2) return null;
  // D-72 extended (D-84 revision): the safe answers; if none, the answers that break no primary
  // goal; only if every answer breaks one, all of them. No adviser backs a goal-breaking card
  // while another card breaks none
  const safe = opts.filter((x) => !hurtsGoal(x.i));
  const unbroken = opts.filter((x) => x.i.breaks.length === 0);
  const pool = safe.length ? safe : unbroken.length ? unbroken : opts;
  const mission = [...pool].sort(
    (a, b) => missionValue(b.i) - missionValue(a.i) || netScore(b.o) - netScore(a.o),
  )[0];
  const calm =
    pool
      .filter((x) => x !== mission)
      .sort(
        (a, b) =>
          Number(helpsNone(b.i)) - Number(helpsNone(a.i)) ||
          netScore(b.o) - netScore(a.o) ||
          answerCost(a.o, prices) - answerCost(b.o, prices),
      )[0] ?? mission;
  const [mAdv, cAdv] = adviserPair(ctx, mission.o, mission.i, calm.o);
  const agree = calm === mission;
  const cards: CallCard[] = opts.map(({ o, i }) => {
    const side = o === mission.o ? "mission" : o === calm.o ? "calm" : "other";
    const pc = answerCost(o, prices);
    const helped = i.helps.length ? i.helps : i.bonusHelps;
    // The goals this answer hurts, named in its adviser's words (design review DR-INT-3): a quote
    // never says "puts no goal at stake" on a card whose own tag says it hurts one
    const lost = [...i.breaks, ...i.hurts, ...i.bonusHurts];
    const though = lost.length ? `, though it hurts ${listWords(lost)}` : "";
    return {
      id: o.id,
      label: o.label,
      side,
      advisers:
        side === "mission" ? (agree ? [mAdv, cAdv] : [mAdv]) : side === "calm" ? [cAdv] : [],
      why:
        side === "mission"
          ? helped.length
            ? `It moves ${listWords(helped)}${though}.`
            : "It is the answer that costs your mission least."
          : side === "calm"
            ? helpsNone(i)
              ? lost.length
                ? `The steadier answer${though}: every answer here costs a goal.`
                : "It keeps the country steady and puts no goal at stake."
              : `The steadier answer, and it still helps ${listWords(helped)}${though}.`
            : null,
      ...goalsOf(i),
      pc,
      price: prices[o.id] ?? 0,
      successChance: null,
      home: homeOf(o.effects),
      blocked: blockedBy(world, pc, bank),
    };
  });
  const card = (o: DecisionOption) => cards.find((c) => c.id === o.id) as CallCard;
  const chief = [card(mission.o), card(calm.o)].find((c) => !c.blocked)?.id ?? null;
  const fallback = d.options.find((o) => o.id === d.defaultOptionId) ?? d.options[0];
  const di = optionImpact(world, fallback, ctx);
  const lost = [...di.breaks, ...di.hurts];
  const othersCost = [
    ...new Set(opts.filter((x) => x !== mission).flatMap((x) => [...x.i.breaks, ...x.i.hurts])),
  ];
  return {
    id: d.id,
    kind: "crisis",
    title: d.title,
    cards,
    missionCard: mission.o.id,
    calmCard: calm.o.id,
    chiefPick: chief,
    guide: agree
      ? `Your advisers agree on ${mission.o.label}.${othersCost.length ? ` The others cost you: ${listWords(othersCost)}.` : ""}`
      : `For your mission: ${mission.o.label}. To keep things calm: ${calm.o.label}.`,
    skip: {
      label: "Skip",
      text: `The cabinet waits: ${fallback.label}.${lost.length ? ` It costs ${listWords(lost)}.` : ""}`,
      optionId: fallback.id,
      hurts: di.hurts,
      breaks: di.breaks,
      bonusHurts: di.bonusHurts,
    },
    gap: Math.max(...values) - Math.min(...values),
    trade: isTrade(cards),
  };
}

/**
 * The mission move (R1 b): the advisers' proposals that push a goal, safe (not dangerous, no
 * mission warning, decent odds), one card each (at most MOVE_CARDS), plus Hold this month backed
 * by another adviser. Null when no order on offer pushes the mission.
 */
export function missionMove(
  world: WorldState,
  suggestions: Suggestion[],
  ctx: ImpactContext | null = impactContext(world),
  bank = world.politicalCapital,
): YourCall | null {
  const cards: CallCard[] = [];
  for (const s of suggestions) {
    if (cards.length >= MOVE_CARDS) break;
    if (DANGEROUS.has(s.action.type) || !isMissionOrder(world, s.action, ctx)) continue;
    if (
      cards.some(
        (c) =>
          c.action?.type === s.action.type &&
          c.action?.targetCountryId === s.action.targetCountryId,
      )
    )
      continue;
    const preview = previewAction(world, s.action);
    if (preview.blocked || preview.missionWarning) continue;
    if (preview.successChance !== null && preview.successChance < MIN_ODDS) continue;
    const impact = actionImpact(world, s.action, ctx);
    // D-72 on the mission move: no adviser backs an order that hurts a goal (Hold is always safe)
    if (hurtsGoal(impact)) continue;
    const pc = actionCostPC(s.action);
    cards.push({
      id: `order:${cards.length}`,
      label: s.label,
      side: "mission",
      advisers: [s.who],
      why: s.why,
      ...goalsOf(impact),
      pc,
      price: 0,
      successChance: preview.successChance,
      home: homeOf(actionEffects(s.action)),
      action: s.action,
      blocked: blockedBy(world, pc, bank),
    });
  }
  if (!cards.length) return null;
  const holdBy: Advisor =
    cards[0].advisers[0] !== "Chief of Staff" ? "Chief of Staff" : "Interior Minister";
  // What the player keeps is the desk's to say (ui/src/lib/budget.ts capitalOutlook): the engine
  // sees the bank before this month's choices, so a number here was never what stays (DR-INT-2)
  const keep = "No order, so no political capital is spent on it.";
  cards.push({
    id: "hold",
    label: "Hold this month",
    side: "hold",
    advisers: [holdBy],
    why: `No move for your mission this month. ${keep}`,
    helps: [],
    hurts: [],
    breaks: [],
    bonusHelps: [],
    bonusHurts: [],
    pc: 0,
    price: 0,
    successChance: null,
    home: 0,
    blocked: null,
  });
  const first = cards.find((c) => c.side === "mission" && !c.blocked);
  return {
    id: "mission-move",
    kind: "move",
    title: "The move for your mission",
    cards,
    missionCard: cards[0].id,
    calmCard: "hold",
    chiefPick: first?.id ?? null,
    guide: `For your mission: ${cards[0].label}. To keep political capital: Hold this month.`,
    skip: {
      label: "Hold this month",
      text: `No move for your mission. ${keep}`,
      optionId: null,
      hurts: [],
      breaks: [],
      bonusHurts: [],
    },
    gap: 0,
    trade: isTrade(cards),
  };
}

/**
 * The cabinet's plan for the month (D-84): the calls (at most MAX_CALLS: the crisis that matters
 * most for the mission, then the mission move), the routine Accept all decides (other crises on
 * the cabinet pick paid in order, upkeep orders leaving the reserve for the calls, then meetings),
 * and what the Chief of Staff adds when the player lets them make the calls.
 */
export function buildAdvice(world: WorldState): Advice {
  const ctx = impactContext(world);
  const suggestions = computeSuggestions(world);
  const bank = world.politicalCapital;
  const prices: Record<string, Record<string, number>> = {};
  for (const d of [...world.pendingDecisions, ...(world.agenda ?? [])]) {
    const p = itemPrices(world, d, ctx);
    if (Object.keys(p).length) prices[d.id] = p;
  }
  const priceOf = (id: string) => prices[id] ?? {};

  // The calls: crises by how much the mission side matters, then the mission move
  const crisisCalls = world.pendingDecisions
    .map((d, i) => ({ i, call: crisisCall(world, d, ctx, priceOf(d.id), bank) }))
    .filter((x): x is { i: number; call: YourCall } => x.call !== null)
    .sort((a, b) => b.call.gap - a.call.gap || a.i - b.i);
  const move = missionMove(world, suggestions, ctx, bank);
  const calls = [
    ...crisisCalls
      .slice(0, move ? MAX_CALLS - 1 : MAX_CALLS)
      .sort((a, b) => a.i - b.i)
      .map((x) => x.call),
    ...(move ? [move] : []),
  ];
  const callIds = new Set(calls.map((c) => c.id));

  // The routine: cabinet picks on the other crises, paid in order
  const cabinetPicks: Record<string, string> = {};
  const missionPicks: Record<string, string> = {};
  const missionNotes: Record<string, MissionNote> = {};
  const routine: RoutineItem[] = [];
  let pc = bank;
  let pcMission = bank;
  for (const d of world.pendingDecisions) {
    const c = cabinetPick(world, d, pc, ctx, priceOf(d.id));
    cabinetPicks[d.id] = c.id;
    const note = missionNote(world, d, pcMission, ctx, c, priceOf(d.id));
    if (note) missionNotes[d.id] = note;
    if (!callIds.has(d.id)) {
      pc -= answerCost(c, priceOf(d.id)) - Math.max(0, c.effects.pc ?? 0);
      routine.push({ kind: "crisis", id: d.id, optionId: c.id, label: c.label });
    }
    const m = missionPick(world, d, pcMission, ctx, priceOf(d.id));
    missionPicks[d.id] = m.id;
    pcMission -= answerCost(m, priceOf(d.id)) - Math.max(0, m.effects.pc ?? 0);
  }
  // The reserve: the dearest card of an open call, 1 to 3
  const dearest = Math.max(0, ...calls.flatMap((c) => c.cards.map((x) => x.pc)));
  const reserve = Math.min(RESERVE_MAX, Math.max(RESERVE_PC, dearest));
  const orders = staffOrders(world, pc, suggestions, reserve);
  const spent = orders.reduce((s, o) => s + actionCostPC(o.action), 0);
  const meetings = meetingPlan(world, pc - spent);
  for (const o of orders) routine.push({ kind: "order", id: o.label, label: o.label });
  const meetingCost = Object.entries(meetings.picks).reduce((s, [id, oid]) => {
    const o = world.agenda.find((m) => m.id === id)?.options.find((x) => x.id === oid);
    return s + (o ? answerCost(o, priceOf(id)) - Math.max(0, o.effects.pc ?? 0) : 0);
  }, 0);
  for (const m of world.agenda ?? []) {
    const oid = meetings.picks[m.id];
    if (oid)
      routine.push({
        kind: "meeting",
        id: m.id,
        optionId: oid,
        label: m.options.find((o) => o.id === oid)?.label ?? "",
      });
    else if (meetings.deputies.includes(m.id))
      routine.push({ kind: "deputy", id: m.id, optionId: m.defaultOptionId, label: m.title });
  }

  // The Chief of Staff's calls (the opt-in setting): mission card, else calm, within the bank
  let left = pc - spent - meetingCost;
  const chief: Advice["chief"] = { decisions: {}, orders: [] };
  for (const call of calls) {
    call.chiefPick = null;
    if (call.kind === "crisis") {
      const pick = [call.missionCard, call.calmCard]
        .map((id) => call.cards.find((c) => c.id === id) as CallCard)
        .find((c) => c.pc <= Math.max(0, left));
      if (!pick) continue;
      const d = world.pendingDecisions.find((x) => x.id === call.id);
      const o = d?.options.find((x) => x.id === pick.id);
      chief.decisions[call.id] = pick.id;
      call.chiefPick = pick.id;
      left -= pick.pc - Math.max(0, o?.effects.pc ?? 0);
    } else {
      const pick = call.cards.find((c) => c.side === "mission" && c.action && c.pc <= left);
      call.chiefPick = pick?.id ?? null;
      if (!pick?.action) continue;
      chief.orders.push({
        who: pick.advisers[0] ?? "Chief of Staff",
        label: pick.label,
        why: pick.why ?? "",
        action: pick.action,
        successChance: pick.successChance,
      });
      left -= pick.pc;
    }
  }
  return {
    suggestions,
    cabinetPicks,
    missionPicks,
    meetingPicks: meetings.picks,
    deputies: meetings.deputies,
    staffOrders: orders,
    missionNotes,
    calls,
    routine,
    chief,
    prices,
    reserve,
    sequence: monthSequence(world, calls, routine, ctx),
  };
}

/**
 * The month's sequence (month rules S1, 2.1), as item ids, with no draws: the big crisis first
 * (the order of 2.1), then the mission move, then at most one more card (a second crisis, else
 * an emergency meeting, a leader's call, a staff meeting, an interview or a visit), and the
 * stack: every other meeting and the staff's orders (routine ids), the one tap of Choose all
 * recommended. Nothing in the stack is a crisis, but for a third crisis that may not wait (a
 * telegraph, or one that waited once), which is folded last rather than lost. Month 1 is the
 * opening crisis and the first move only: no more card and no stack, the calendar goes to the
 * ministers.
 */
export function monthSequence(
  world: WorldState,
  calls: YourCall[],
  routine: RoutineItem[],
  ctx: ImpactContext | null = impactContext(world),
): MonthSequence {
  const crises = crisisOrder(world, world.pendingDecisions, ctx);
  const lead = crises[0]?.id ?? null;
  const move = calls.find((c) => c.kind === "move")?.id ?? null;
  if (world.turn < 1) return { lead, move, more: null, stack: [] };
  const agenda = world.agenda ?? [];
  const meeting =
    agenda.find((m) => m.urgency === "URGENT") ??
    agenda.find((m) => m.kind === "CALL" && !!m.askKind) ??
    agenda.find((m) => m.kind === "STAFF") ??
    agenda.find((m) => m.kind === "PRESS" || m.kind === "VISIT") ??
    agenda[0];
  const more = crises[1]?.id ?? meeting?.id ?? null;
  const stack = [
    ...agenda.filter((m) => m.id !== more).map((m) => m.id),
    ...routine.filter((r) => r.kind === "order").map((r) => r.id),
    ...crises.slice(2).map((d) => d.id),
  ];
  return { lead, move, more, stack };
}

/** Mission impact of every option on the desk: decision or meeting id → option id → impact. */
export function deskImpact(world: WorldState): Record<string, Record<string, Impact>> {
  const ctx = impactContext(world);
  const out: Record<string, Record<string, Impact>> = {};
  for (const d of [...world.pendingDecisions, ...(world.agenda ?? [])]) {
    out[d.id] = Object.fromEntries(d.options.map((o) => [o.id, optionImpact(world, o, ctx)]));
  }
  return out;
}

/** Mission impact of each suggested order, by its label. */
export function suggestionImpact(
  world: WorldState,
  suggestions: Suggestion[],
): Record<string, Impact> {
  const ctx = impactContext(world);
  return Object.fromEntries(suggestions.map((s) => [s.label, actionImpact(world, s.action, ctx)]));
}

/**
 * The goal line: objectiveStatus plus, per objective, what on this month's desk helps it, and the
 * month's step (the off-track primary goal with the largest gap that something on the desk moves).
 */
export function missionStatus(world: WorldState, suggestions?: Suggestion[]): ConditionStatus[] {
  const statuses = objectiveStatus(world);
  if (statuses.length === 0) return statuses;
  const ctx = impactContext(world);
  const helps: ObjectiveHelp[][] = statuses.map(() => []);
  const add = (links: Impact["links"], h: ObjectiveHelp) => {
    for (const l of links)
      if (l.effect === "helps" && helps[l.index].length < 4) helps[l.index].push(h);
  };
  for (const d of world.pendingDecisions)
    for (const o of d.options)
      add(optionImpact(world, o, ctx).links, {
        kind: "crisis",
        id: d.id,
        optionId: o.id,
        label: o.label,
      });
  for (const m of world.agenda ?? [])
    for (const o of m.options)
      if (o.id !== m.defaultOptionId)
        add(optionImpact(world, o, ctx).links, {
          kind: "meeting",
          id: m.id,
          optionId: o.id,
          label: o.label,
        });
  for (const s of suggestions ?? computeSuggestions(world)) {
    const { label: _l, ...action } = s.action;
    if (missionWarning(world, action)) continue;
    add(actionImpact(world, action, ctx).links, { kind: "order", label: s.label, action });
  }
  const step = stepIndex(statuses, helps);
  return statuses.map((s, i) => ({
    ...s,
    helps: helps[i],
    ...(i === step ? { step: true } : {}),
  }));
}

/** The month's step objective: unmet primary first (else bonus), largest relative gap, movable. */
export function stepIndex(
  statuses: ConditionStatus[],
  helps?: ObjectiveHelp[][],
): number | undefined {
  const gap = (s: ConditionStatus) =>
    s.now !== undefined && s.need !== undefined
      ? (s.need - s.now) / Math.max(10, Math.abs(s.need))
      : 0.5;
  const pickFrom = (bonus: boolean) =>
    statuses
      .map((s, i) => ({ s, i }))
      .filter(
        ({ s, i }) =>
          s.bonus === bonus && !s.met && !s.failed && (helps === undefined || helps[i].length > 0),
      )
      .sort((a, b) => gap(b.s) - gap(a.s) || a.i - b.i)[0]?.i;
  return pickFrom(false) ?? pickFrom(true);
}

/** The step objective at the start of a month (for the turn report), without the desk scan. */
export function monthStep(world: WorldState): number | undefined {
  const statuses = objectiveStatus(world);
  return statuses.length ? stepIndex(statuses) : undefined;
}
