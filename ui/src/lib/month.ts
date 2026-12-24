import {
  MEETING_SLOTS,
  type ConditionStatus,
  type DecisionOption,
  type DeskFocus,
  type GameState,
  type Impact,
  type Meeting,
  type PendingAction,
  type PendingDecision,
  type WorldState,
  type YourCall,
  approveProposal,
  capitalLeft,
  committedActions,
  countryName,
  fetchPreview,
  leftAnswer,
  orderKey,
  useGameStore,
} from '../store/gameStore';
import { DANGEROUS, computeSuggestions, crisisStaffPick, meetingPriority, meetingSuggestion } from './staff';
import { pcCost } from './actions';
import { MAX_ORDERS } from './budget';
import { ADVISOR_NAMES, effectArrows } from './format';
import { TERMS } from './glossary';
import { fmtForecast, isRate, shownValue } from './numbers';

/** One honest line for both sides of a mixed answer, for a card folded to fit (QA4-S2-4). */
export function mixedLine(mt: MissionTag): string | null {
  if (!mt.also) return null;
  const n = mt.more + 1;
  return `Mixed: ${mt.text.startsWith('Breaks') ? 'breaks' : 'hurts'} ${n} ${n > 1 ? 'goals' : 'goal'}, helps ${mt.also.count}`;
}

/**
 * The month's starting position on the desk: every crisis on the staff pick, up to two staff
 * orders proposed within the capital (F-02-4: proposals spend nothing until approved, and Execute
 * leaves unapproved ones out), meetings suggested but waiting for approval. Applied once per save
 * and month, client side (the server only ever sees the final choices). The player's edits are
 * saved per save and month, so a reload comes back to the same desk.
 */

interface Stored {
  pendingActions: PendingAction[];
  decisionChoices: Record<string, string>;
  reviewed: Record<string, true>;
  dismissedStaff: string[];
  /** Agenda items skipped on purpose (lib/agenda.ts); absent on desks saved before the agenda. */
  skipped?: Record<string, true>;
}

const storeKey = (key: string) => `worldconflict.pending.${key}`;
/** Mirrors src/core/advisors.ts STAFF_ORDERS, RESERVE_PC and MIN_ODDS (tests compare them). */
export const STAFF_ORDERS = 3;
/** The staff always leave this much political capital for the player's own orders. */
export const RESERVE_PC = 1;
/** Orders with worse odds than this are left for the player to decide. */
export const MIN_ODDS = 0.35;

/**
 * The crises that are "Your call" this month (D-84): Accept all never decides them, unless the
 * player turned on "Let the Chief of Staff make my calls" (then Accept all takes advice.chief).
 */
export function callCrisisIds(s: GameState = useGameStore.getState()): Set<string> {
  return new Set((s.advice?.calls ?? []).filter((c) => c.kind === 'crisis').map((c) => c.id));
}

/** An answer's D-84 price (src/core/costs.ts PUSH_PC), charged by the engine when it is chosen. */
function answerPrice(s: GameState, itemId: string, optionId: string): number {
  return s.advice?.prices?.[itemId]?.[optionId] ?? 0;
}

/** The Chief of Staff's answer to a call crisis, when the player lets them make the calls. */
function chiefPickFor(s: GameState, d: PendingDecision): DecisionOption | undefined {
  if (!s.chiefCalls || !callCrisisIds(s).has(d.id)) return undefined;
  const id = s.advice?.chief?.decisions[d.id];
  return id ? d.options.find((o) => o.id === id) : undefined;
}

/** A crisis's default: the answer the engine sends for it when nobody answers (defaultOptionId). */
export function defaultAnswer(d: Pick<PendingDecision, 'options' | 'defaultOptionId'>): DecisionOption {
  return d.options.find((o) => o.id === d.defaultOptionId) ?? d.options[0];
}

/** The Chief of Staff's pick on a call, when the player lets them make the calls (else undefined). */
export function chiefPick(s: GameState, d: PendingDecision): DecisionOption | undefined {
  return chiefPickFor(s, d);
}

/**
 * The answer a crisis left alone sends this month (the month's rules D1, decision 4.2): its
 * default, or on a call the Chief of Staff's pick when the player lets them make the calls. This
 * is what the harness's `none` play sends (scripts/policies.ts withDefaults) and what "If you
 * leave it" marks on its card.
 */
export function leaveAnswer(s: GameState, d: PendingDecision): DecisionOption {
  return chiefPickFor(s, d) ?? defaultAnswer(d);
}

/** The skipped key of a crisis let pass with no answer (Background's "Let it pass"). */
export const passKey = (id: string) => `pass:${id}`;

/**
 * Whether the engine accepts no answer for a crisis this month (src/core/turn.ts resolveDecisions):
 * before its deadline month an unanswered crisis passes with no effect; from it the default runs.
 */
export function mayPass(world: Pick<WorldState, 'turn'> | null | undefined, d: PendingDecision): boolean {
  return !!world && leftAnswer(world, d) === null;
}

/** A crisis the player let pass on purpose, while the engine still accepts no answer for it. */
export function isPassed(s: GameState, d: PendingDecision): boolean {
  return !!s.skipped?.[passKey(d.id)] && mayPass(s.worldState, d);
}

/**
 * The crisis answers the desk starts on, so what the desk shows is what Execute sends (decision
 * 4.2, the month's rules D1): every crisis the player has not answered, calls included, on what
 * leaving it sends (leaveAnswer: its default, or the Chief of Staff's pick on a call when they make
 * the calls); a crisis let pass on purpose with none; an answer the player chose (reviewed) is
 * always kept. The cabinet's pick goes only by a press, or by Choose all recommended on the stack.
 */
export function crisisChoices(s: GameState, current: Record<string, string>, reviewed: Record<string, true> = s.reviewed): Record<string, string> {
  const world = s.worldState;
  const choices: Record<string, string> = { ...current };
  if (!world) return choices;
  for (const d of s.pendingDecisions) {
    const held = d.options.find((o) => o.id === choices[d.id]);
    const pick = reviewed[d.id] && held ? held : isPassed(s, d) ? undefined : leaveAnswer(s, d);
    if (pick) choices[d.id] = pick.id;
    else delete choices[d.id];
  }
  return choices;
}

function readStored(key: string): Stored | null {
  try {
    const raw = localStorage.getItem(storeKey(key));
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

// ============================================================================
// "Your call" (D-84, decision-accept-all.md R1, R2): the things Choose all never decides
// ============================================================================

export interface CallSet {
  /** Crises that are calls (decision ids). */
  crises: Set<string>;
  /** Meetings that are calls: none since D-84 (the engine's calls are crises and the mission move). */
  meetings: Set<string>;
  /** The mission move's orders (orderKey of each card that queues one). */
  moves: Set<string>;
  /** The engine's call by id ('move' for the mission move). */
  byId: Record<string, YourCall>;
  /** The mission move, when the engine sends one. */
  move?: YourCall;
  /** "Let the Chief of Staff make my calls" (Settings): Choose all decides them too. */
  chief: boolean;
}

/**
 * The month's calls, as the engine sends them (`advice.calls`, src/core/advisors.ts buildAdvice):
 * the crises that matter most for the mission, then the mission move. Nothing is derived here, so
 * the desk and the engine always agree on what is a call.
 */
export function callSet(state: GameState = useGameStore.getState()): CallSet {
  const out: CallSet = { crises: new Set(), meetings: new Set(), moves: new Set(), byId: {}, chief: !!state.chiefCalls };
  if (!state.worldState) return out;
  for (const c of state.advice?.calls ?? []) {
    if (c.kind === 'move') {
      out.byId.move = c;
      out.move = c;
      for (const card of c.cards) if (card.action) out.moves.add(orderKey(card.action));
    } else {
      out.byId[c.id] = c;
      out.crises.add(c.id);
    }
  }
  return out;
}

/** The first thing that needs the player: a crisis, else a meeting, else the staff orders. */
export function firstFocus(): DeskFocus {
  const s = useGameStore.getState();
  if (s.pendingDecisions[0]) return { kind: 'crisis', id: s.pendingDecisions[0].id };
  const m = s.worldState?.agenda?.[0];
  if (m) return { kind: 'meeting', id: m.id };
  return { kind: 'suggestions' };
}

let setupRunning: string | null = null;

/**
 * The view a new month opens in (QA3R-5b): the player's own choice of Map or Desk is kept from
 * month to month; only a session's first month opens on the desk.
 */
export function monthDeskMode(turn: number, current: 'map' | 'desk'): 'map' | 'desk' {
  return turn === 0 ? 'desk' : current;
}

export async function setupMonth(): Promise<void> {
  const s = useGameStore.getState();
  const world = s.worldState;
  if (!world || !s.saveId || s.gameOver) return;
  const key = `${s.saveId}:${world.turn}`;
  if (s.monthKey === key || setupRunning === key) return;
  setupRunning = key;
  try {
    // Forget the desks of earlier months of this save
    try {
      const prefix = storeKey(`${s.saveId}:`);
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k?.startsWith(prefix) && k !== storeKey(key)) localStorage.removeItem(k);
      }
    } catch {
      /* storage unavailable */
    }
    const stored = readStored(key);
    if (stored) {
      // A saved desk follows the same rules: a crisis gets a missing staff pick, an unreviewed call
      // follows the Chief of Staff setting (no answer when it is off)
      const reviewed = stored.reviewed ?? {};
      useGameStore.setState({ skipped: {}, ...stored, reviewed, decisionChoices: crisisChoices({ ...s, skipped: stored.skipped ?? {} }, stored.decisionChoices ?? {}, reviewed), agendaKey: null, review: false, listOpen: false, monthKey: key, deskMode: monthDeskMode(world.turn, s.deskMode) });
      useGameStore.setState({ focus: firstFocus() });
      return;
    }
    // 1. Crises: every one on what leaving it sends, its default (or the Chief of Staff's pick on a
    //    call when they make the calls), crisisChoices
    const choices = crisisChoices({ ...s, skipped: {} }, s.decisionChoices, {});
    useGameStore.setState({ decisionChoices: choices, reviewed: {}, dismissedStaff: [], skipped: {}, agendaKey: null, review: false, listOpen: false, monthKey: key, deskMode: monthDeskMode(world.turn, s.deskMode) });
    useGameStore.setState({ focus: firstFocus() });
    // 2. Orders: up to STAFF_ORDERS (three) safe staff proposals within the capital (the engine's staffOrders rule:
    //    affordable after the crisis picks, leaving RESERVE_PC). Proposals hold nothing, so the
    //    running total of proposed costs stands in for the capital they would take.
    if (!useGameStore.getState().staffOrders) return;
    const me = world.countries.find((c) => c.id === world.playerCountryId);
    // The engine's staff queue first (variety rules: no order type two months running, at most
    // twice in four months; safe and affordable), else the top suggestions. With the month's
    // sequence only the stack's orders are proposed (Choose all recommended's), so month 1, whose
    // sequence has no stack, proposes none (the month's rules S1)
    const stack = s.advice?.sequence ? new Set(s.advice.sequence.stack) : null;
    const suggestions = (s.advice?.staffOrders ?? computeSuggestions(world, s.playerView, me)).filter((x) => !stack || stack.has(x.action.label));
    // Last month's orders: the staff do not repeat one on their own
    const lastMonth = new Set((world.turnReport?.orders ?? []).map((o) => o.label));
    let queued = 0;
    let proposedPc = 0;
    for (const sug of suggestions) {
      if (queued >= STAFF_ORDERS) break;
      const now = useGameStore.getState();
      if (now.monthKey !== key) return; // the month moved on while we waited for a preview
      if (DANGEROUS.has(sug.action.type)) continue;
      if (now.pendingActions.some((a) => orderKey(a) === orderKey(sug.action))) continue;
      if (lastMonth.has(sug.action.label)) continue;
      if (pcCost(sug.action.type) > capitalLeft(now) - proposedPc - RESERVE_PC) continue;
      const preview = await fetchPreview(sug.action);
      if (!preview || preview.blocked || preview.missionWarning) continue;
      const odds = preview.successChance == null ? 1 : preview.successChance > 1 ? preview.successChance / 100 : preview.successChance;
      if (odds < MIN_ODDS) continue;
      if (useGameStore.getState().monthKey !== key) return;
      useGameStore.getState().addPendingAction({ ...sug.action, preview, origin: 'staff', why: `${sug.who}: ${sug.why}`, proposed: true });
      proposedPc += pcCost(sug.action.type);
      queued++;
    }
    // 3. The mission move is the player's call (D-84); with the Chief of Staff making the calls,
    //    their first mission proposal joins the recommended orders
    if (!useGameStore.getState().chiefCalls) return;
    for (const sug of s.advice?.chief?.orders ?? []) {
      const now = useGameStore.getState();
      if (now.monthKey !== key) return;
      if (now.pendingActions.some((a) => orderKey(a) === orderKey(sug.action))) continue;
      const preview = await fetchPreview(sug.action);
      if (!preview || preview.blocked || useGameStore.getState().monthKey !== key) continue;
      useGameStore.getState().addPendingAction({ ...sug.action, preview, origin: 'staff', why: `${sug.who}: ${sug.why}`, proposed: true });
    }
  } finally {
    setupRunning = null;
  }
}

/**
 * Every staff suggestion not yet approved, in the engine's order (advisors.ts buildAdvice): crisis
 * picks to confirm, then staff proposals that fit the capital and order slots, then meetings to
 * attend with what is left.
 */
export interface Approvals {
  /** Crisis ids Choose all answers, each on its pick in `picks`. */
  crises: string[];
  /** The answer Choose all gives each crisis of `crises`. */
  picks: Record<string, string>;
  orders: number[];
  meetings: Array<{ id: string; optionId: string }>;
  deputies: string[];
}

export function pendingApprovals(): Approvals {
  const s = useGameStore.getState();
  const world = s.worldState;
  if (!world) return { crises: [], picks: {}, orders: [], meetings: [], deputies: [] };
  // A thing the player skipped on purpose is not "still to do" (design-agenda 0.12): Choose all leaves it
  const skipped = s.skipped ?? {};
  const seq = s.advice?.sequence;
  // The month's sequence (the month's rules S1, the harness's staff play): Choose all recommended
  // acts on the folded stack only, on the staff's picks (advice.routine); the steps keep one press
  // each and stay on their default until pressed. Month 1's sequence has no stack: nothing to choose
  const stack = seq ? new Set(seq.stack) : null;
  const routine = (s.advice?.routine ?? []).filter((r) => !stack || stack.has(r.id));
  const picks: Record<string, string> = {};
  let crises: string[];
  if (stack) {
    crises = routine
      .filter((r) => r.kind === 'crisis' && r.optionId)
      .map((r) => s.pendingDecisions.find((d) => d.id === r.id && !s.reviewed[d.id] && !skipped[`crisis:${d.id}`] && !isPassed(s, d)))
      .filter((d): d is PendingDecision => !!d)
      .map((d) => {
        picks[d.id] = routine.find((r) => r.id === d.id)?.optionId as string;
        return d.id;
      });
  } else {
    // A payload with no sequence (saved before iteration 5): every crisis still to do, on the
    // cabinet's pick; a call stays open unless the Chief of Staff makes the calls (D-84)
    const calls = callCrisisIds(s);
    crises = s.pendingDecisions
      .filter((d) => !s.reviewed[d.id] && !skipped[`crisis:${d.id}`] && !isPassed(s, d) && (!calls.has(d.id) || (s.chiefCalls && !!s.advice?.chief?.decisions[d.id])))
      .map((d) => {
        picks[d.id] = (chiefPickFor(s, d) ?? cabinetPick(d)).id;
        return d.id;
      });
  }
  const moves = callSet(s).moves;
  let pc = Math.max(0, capitalLeft(s));
  let slots = MAX_ORDERS - committedActions(s.pendingActions).length;
  const orders: number[] = [];
  s.pendingActions.forEach((a, i) => {
    // A skipped group leaves its orders out: the mission move (Hold) or the recommended orders
    if (!a.proposed || (moves.has(orderKey(a)) ? skipped.move : skipped.orders)) return;
    // With the sequence, the stack's orders only: the mission move is a step, chosen by its own press
    if (stack && !stack.has(a.label)) return;
    const cost = pcCost(a.type);
    if (cost > pc || slots <= 0) return;
    pc -= cost;
    slots--;
    orders.push(i);
  });
  // Month 1 (lib/agenda simpleAgenda): the ministers take the meetings with the usual answer, so
  // nothing about them is recommended or chosen, unless the player asked to see them
  const agenda = world.turn < 1 && !s.deskShown ? [] : (world.agenda ?? []);
  const attending = agenda.filter((m) => s.decisionChoices[m.id] && s.decisionChoices[m.id] !== m.defaultOptionId).length;
  let free = MEETING_SLOTS - attending;
  const meetings: Array<{ id: string; optionId: string }> = [];
  // The stack's meetings the staff attend (advice.routine), else every meeting by its priority
  const candidates = stack
    ? routine.flatMap((r) => {
        const m = r.kind === 'meeting' ? agenda.find((x) => x.id === r.id) : undefined;
        const o = m?.options.find((x) => x.id === r.optionId);
        return m && o ? [{ m, o }] : [];
      })
    : meetingPriority(agenda, world.objective).flatMap((m) => {
        const o = meetingSuggestion(m);
        return o ? [{ m, o }] : [];
      });
  for (const { m, o } of candidates) {
    if (free <= 0) break;
    if (s.decisionChoices[m.id]) continue;
    // Its D-84 price too (the engine charges it, the meters count it, lib/budget.ts)
    const cost = -(o.effects.pc ?? 0) + answerPrice(s, m.id, o.id);
    if (cost > 0 && cost > pc) continue;
    pc -= Math.max(0, cost);
    meetings.push({ id: m.id, optionId: o.id });
    free--;
  }
  // Every other open meeting goes to a deputy, so the calendar is settled (with the sequence, the
  // stack's; a step's meeting keeps its own press)
  const taken = new Set(meetings.map((m) => m.id));
  const deputies = agenda.filter((m) => !s.decisionChoices[m.id] && !taken.has(m.id) && m.defaultOptionId && (!stack || stack.has(m.id))).map((m) => m.id);
  return { crises, picks, orders, meetings, deputies };
}

/**
 * Choose all recommended: answer the stack's crises on the staff's picks, approve the stack's staff
 * proposals that fit and attend the stack's meetings the staff attend (the rest go to deputies).
 * This is what the balance harness's staff play sends (scripts/policies.ts staffMonth), held by
 * tests/ui/month-parity.spec.ts.
 */
export function approveAll(): void {
  const { crises, picks, orders, meetings, deputies } = pendingApprovals();
  for (const i of orders) approveProposal(i);
  const s = useGameStore.getState();
  const reviewed = { ...s.reviewed };
  const choices = { ...s.decisionChoices };
  for (const id of crises) {
    reviewed[id] = true;
    if (picks[id]) choices[id] = picks[id];
  }
  for (const m of meetings) {
    choices[m.id] = m.optionId;
    reviewed[m.id] = true;
  }
  const agenda = s.worldState?.agenda ?? [];
  for (const id of deputies) {
    const m = agenda.find((x) => x.id === id);
    if (m?.defaultOptionId) choices[id] = m.defaultOptionId;
  }
  useGameStore.setState({ reviewed, decisionChoices: choices });
}

// The Chief of Staff setting changed mid-month: a call the player has not answered follows it at
// once (their pick when on, no answer when off), so the desk and Execute never disagree
useGameStore.subscribe((st, prev) => {
  if (st.chiefCalls === prev.chiefCalls || !st.monthKey) return;
  const choices = crisisChoices(st, st.decisionChoices);
  const same = Object.keys(choices).length === Object.keys(st.decisionChoices).length && Object.entries(choices).every(([k, v]) => st.decisionChoices[k] === v);
  if (!same) useGameStore.setState({ decisionChoices: choices });
});

// Save the desk on every change, per save and month
useGameStore.subscribe((st, prev) => {
  if (!st.monthKey || setupRunning === st.monthKey) return;
  if (st.pendingActions === prev.pendingActions && st.decisionChoices === prev.decisionChoices && st.reviewed === prev.reviewed && st.dismissedStaff === prev.dismissedStaff && st.skipped === prev.skipped) return;
  try {
    const data: Stored = { pendingActions: st.pendingActions, decisionChoices: st.decisionChoices, reviewed: st.reviewed, dismissedStaff: st.dismissedStaff, skipped: st.skipped };
    localStorage.setItem(storeKey(st.monthKey), JSON.stringify(data));
  } catch {
    /* storage unavailable or full */
  }
});

// ============================================================================
// The month's hierarchy (design-month.md 3): one move, one goal, one result
// ============================================================================

/** Next month's political capital refill (src/core/costs.ts politicalCapitalIncome). */
export function pcIncome(world: WorldState | null | undefined): number {
  if (!world) return 2;
  return 2 + (world.mode === 'FLASHPOINT' ? 1 : 0) + (world.difficulty === 'ANALYST' ? 1 : 0);
}

/** The cabinet's pick for a crisis (the engine's consensus when the payload has it). */
export function cabinetPick(d: PendingDecision): DecisionOption {
  return crisisStaffPick(d, useGameStore.getState().worldState?.objective);
}

/** The option with the best mission score (engine). */
export function missionPick(d: PendingDecision): DecisionOption | undefined {
  const id = useGameStore.getState().advice?.missionPicks[d.id];
  return id ? d.options.find((o) => o.id === id) : undefined;
}

/** What the staff answer in a meeting (engine pick first). */
export function meetingPick(m: Meeting): DecisionOption | undefined {
  const id = useGameStore.getState().advice?.meetingPicks[m.id];
  return (id ? m.options.find((o) => o.id === id) : undefined) ?? meetingSuggestion(m);
}

export type SelectionKind = 'cabinet' | 'approved' | 'yours' | 'waiting' | 'deputy';

export interface Selection {
  kind: SelectionKind;
  option?: DecisionOption;
  /** "Recommended: Back channel via Muscat" (D-72) */
  text: string;
  /** "Recommended" (rows and tags where the option name does not fit) */
  word: string;
}

/** A crisis let pass on purpose, in the content consultant's words (Background's control). */
export const PASS_TEXT = 'Let it pass: no answer, no effect';

/** A crisis once let pass, wherever its state is named: never "Skipped", never an answer Execute sends. */
export const PASSED_TEXT = 'Let pass: no answer, no effect';

/**
 * What leaving a crisis does, in the desk's words: Execute sends its default (the month's rules D1,
 * decision 4.2), "If you leave it: Politely decline", with the political capital the engine charges
 * for it when it has any. The one source for the badge, the Skip card and the plan (D-85 item 5).
 * A crisis left alone sends its default in any month, so no month is read.
 */
export function leaveText(d: PendingDecision): string {
  const o = defaultAnswer(d);
  if (!o) return '';
  const cost = Math.max(0, -(o.effects.pc ?? 0) + answerPrice(useGameStore.getState(), d.id, o.id));
  return `If you leave it: ${o.label}${cost ? ` · ◆ ${cost}` : ''}`;
}

/** The named selection state of a crisis (never "Your call"). */
export function crisisSelection(d: PendingDecision, choices: Record<string, string>, reviewed: Record<string, true>): Selection {
  // The recommended answer: the Chief of Staff's on a call when they make the calls, else the
  // cabinet's. The answer shown is the one in choices, which is what Execute sends: left alone a
  // crisis is on its default and says so ("If you leave it"), never "Recommended"; a crisis let
  // pass has none
  const s = useGameStore.getState();
  const chief = chiefPickFor(s, d);
  const cab = chief ?? cabinetPick(d);
  const chosen = d.options.find((o) => o.id === choices[d.id]);
  if (!chosen) return { kind: 'waiting', text: `${PASSED_TEXT}.`, word: 'Let pass' };
  if (!reviewed[d.id] && chief?.id === chosen.id) return { kind: 'cabinet', option: chosen, text: `Recommended: ${chosen.label}`, word: 'Recommended' };
  if (!reviewed[d.id]) return { kind: 'waiting', option: chosen, text: `No answer yet. ${leaveText(d)}`, word: 'No answer yet' };
  if (chosen.id === cab.id) return { kind: 'approved', option: chosen, text: `You chose: ${chosen.label}`, word: 'You chose' };
  return { kind: 'yours', option: chosen, text: `Your pick: ${chosen.label}`, word: 'Your pick' };
}

/** The named selection state of a meeting. */
export function meetingSelection(m: Meeting, choices: Record<string, string>, reviewed: Record<string, true>): Selection {
  const pick = choices[m.id];
  const sugg = meetingPick(m);
  if (!pick) return { kind: 'waiting', option: sugg, text: sugg ? `Staff would answer: ${sugg.label}` : 'Waiting for you', word: 'Waiting' };
  if (pick === m.defaultOptionId) return { kind: 'deputy', text: 'Your minister takes it', word: 'Minister' };
  const o = m.options.find((x) => x.id === pick);
  if (o && sugg && o.id === sugg.id && !reviewed[m.id]) return { kind: 'cabinet', option: o, text: `Staff attend: ${o.label}`, word: 'Staff attend' };
  if (o && sugg && o.id === sugg.id) return { kind: 'approved', option: o, text: `You chose: ${o.label}`, word: 'You chose' };
  return { kind: 'yours', option: o, text: `Your pick: ${o?.label ?? ''}`, word: 'Your pick' };
}

export interface MissionTag {
  tone: 'risk' | 'help' | 'bonus';
  text: string;
  /** Other goals moved the same way as the tag says (shown as "+1 more"): a "Hurts" tag counts
   *  only goals it breaks or hurts, never the ones it helps (design review DR-INT-4). */
  more: number;
  /** A mixed answer: what it also helps, named ("Helps: Iran never tests a bomb and ..."), and how
   *  many goals: a card folded to fit keeps both sides on one line, never only its Hurts (QA4-S2-4). */
  also?: { tone: 'help' | 'bonus'; text: string; count: number };
}

/**
 * A goal's name in a tag, a goal list or a consequence line: the words the mission line uses (its
 * short label, "Voters stay on side"), never the raw threshold in its brackets ("approval 56%+"),
 * which reads as a number without a goal. The numbers stay one press away on the mission.
 */
export function goalName(c: Pick<ConditionStatus, 'label' | 'short'> | undefined, fallback = ''): string {
  if (!c) return fallback;
  return c.short ?? c.label.replace(/\s*[(:].*$/, '');
}

/**
 * The mission tag: breaks, then hurts, then helps, then helps a bonus (design-month 3.4). Its "+n
 * more" counts only goals moved the same way; an answer that hurts one goal and helps another says
 * both, the helped goals named in `also` (design review DR-INT-4: "Hurts: X (+2 more)" counted
 * the goals the answer helps).
 */
export function missionTag(impact: Impact | undefined, status: ConditionStatus[]): MissionTag | null {
  if (!impact) return null;
  const name = (effect: 'helps' | 'hurts' | 'breaks', bonus: boolean, fallback: string) => {
    const link = impact.links?.find((l) => l.effect === effect && l.bonus === bonus);
    return goalName(link ? status[link.index] : undefined, fallback);
  };
  /** Every goal helped, by name (the links when they name them all, else the engine's labels). */
  const helped = (bonus: boolean, fallback: string[]) => {
    const linked = (impact.links ?? []).filter((l) => l.effect === 'helps' && l.bonus === bonus).map((l) => goalName(status[l.index], ''));
    return linked.length === fallback.length && linked.every(Boolean) ? linked : fallback;
  };
  const list = (xs: string[]) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, 2).join(', ')} and ${xs.length - 2} more`);
  const risk = impact.breaks.length + impact.hurts.length;
  const helps = helped(false, impact.helps);
  const bonus = helped(true, impact.bonusHelps);
  const also = helps.length
    ? { tone: 'help' as const, text: `Helps: ${list(helps)}`, count: helps.length }
    : bonus.length
      ? { tone: 'bonus' as const, text: `Helps: ${list(bonus)} (bonus)`, count: bonus.length }
      : undefined;
  if (impact.breaks.length) return { tone: 'risk', text: `Breaks: ${name('breaks', false, impact.breaks[0])}`, more: risk - 1, ...(also ? { also } : {}) };
  if (impact.hurts.length) return { tone: 'risk', text: `Hurts: ${name('hurts', false, impact.hurts[0])}`, more: risk - 1, ...(also ? { also } : {}) };
  if (impact.helps.length) return { tone: 'help', text: `Helps: ${name('helps', false, impact.helps[0])}`, more: impact.helps.length + impact.bonusHelps.length - 1 };
  if (impact.bonusHelps.length) return { tone: 'bonus', text: `Helps: ${name('helps', true, impact.bonusHelps[0])} (bonus)`, more: impact.bonusHelps.length - 1 };
  return null;
}

const possessive = (n: string) => (/s$/.test(n) ? `${n}'` : `${n}'s`);
const PLAIN_LABELS = new Set(['Approval', 'Stability', 'Legitimacy', 'Economy', 'Mobilization', 'Counter-intel']);

export interface EffectWord {
  text: string;
  tone: 'up' | 'down';
  strength: number;
}

/** Effect arrows in words, strongest first: "Approval up a lot", "Yemen's view of you up". */
export function effectWords(o: DecisionOption): EffectWord[] {
  return effectArrows(o, countryName)
    .map((a) => {
      const how = `${a.dir === 'up' ? 'up' : 'down'}${a.strength >= 3 ? ' a lot' : ''}`;
      let text: string;
      if (a.label === 'WAR') text = 'Starts a war';
      else if (a.label === 'Airstrike') text = 'Air strikes';
      else if (['Consequences later', 'Coup-proofed'].includes(a.label) || /^(Ceasefire with|Gaza (war|truce))/.test(a.label)) text = a.label;
      else if (a.label === 'Tension') text = `World tension ${how}`;
      else if (a.label === 'Pol. capital') text = `Political capital ${how}`;
      else if (a.label === 'Allies' || a.label === 'Rivals') text = `${a.label}' view of you ${how}`;
      else if (PLAIN_LABELS.has(a.label) || /Gaza|West Bank|Ground held|Settlement/.test(a.label)) text = `${a.label} ${how}`;
      else text = `${possessive(a.label)} view of you ${how}`;
      return { text, tone: a.good ? ('up' as const) : ('down' as const), strength: a.strength };
    })
    .sort((x, y) => y.strength - x.strength);
}

export type PrimaryItem = { kind: 'crisis'; decision: PendingDecision } | { kind: 'meeting'; meeting: Meeting } | { kind: 'quiet' } | null;

/** The month's one primary decision (design-month 3.2): first match wins. */
export function primaryItem(state: GameState = useGameStore.getState()): PrimaryItem {
  const world = state.worldState;
  if (!world) return null;
  const ds = state.pendingDecisions;
  const tagged = (d: PendingDecision) => Object.values(state.missionImpact[d.id] ?? {}).some((i) => i.helps.length + i.hurts.length + i.breaks.length > 0);
  const d = ds.find((x) => x.urgency === 'EXISTENTIAL') ?? ds.find(tagged) ?? ds.find((x) => x.urgency === 'URGENT') ?? ds[0];
  if (d) return { kind: 'crisis', decision: d };
  const targets = new Set([...(world.objective?.primary ?? []), ...(world.objective?.bonus ?? [])].flatMap((c) => [c.targetId, c.otherId]).filter(Boolean));
  const m = (world.agenda ?? []).find((x) => x.withCountry && targets.has(x.withCountry));
  if (m) return { kind: 'meeting', meeting: m };
  return { kind: 'quiet' };
}

export function primaryId(p: PrimaryItem): string | undefined {
  return p?.kind === 'crisis' ? p.decision.id : p?.kind === 'meeting' ? p.meeting.id : undefined;
}

export interface PlanLine {
  text: string;
  /** Cabinet picks and staff orders that work against the mission. */
  against: Array<{ id: string; kind: 'crisis' | 'order'; label: string; goal: string }>;
}

/** "Your pick on 1 crisis, 2 staff orders, you attend 2 meetings", plus what works against the mission. */
export function planSummary(state: GameState = useGameStore.getState()): PlanLine {
  const world = state.worldState;
  const parts: string[] = [];
  const crises = state.pendingDecisions.map((d) => crisisSelection(d, state.decisionChoices, state.reviewed));
  const n = (k: number, w: string, ws = `${w}s`) => `${k} ${k === 1 ? w : ws}`;
  const yours = crises.filter((c) => c.kind === 'yours').length;
  const approved = crises.filter((c) => c.kind === 'approved').length;
  const cabinet = crises.filter((c) => c.kind === 'cabinet').length;
  if (yours) parts.push(`your pick on ${n(yours, 'crisis', 'crises')}`);
  if (approved) parts.push(`${n(approved, 'recommended answer')} accepted`);
  if (cabinet) parts.push(`recommended answer on ${n(cabinet, 'crisis', 'crises')}`);
  const open = crises.filter((c) => c.kind === 'waiting').length;
  if (open) parts.push(`no answer yet on ${n(open, 'crisis', 'crises')}`);
  const committed = committedActions(state.pendingActions);
  const staff = committed.filter((a) => a.origin === 'staff').length;
  const mine = committed.length - staff;
  const waiting = state.pendingActions.length - committed.length;
  if (mine) parts.push(n(mine, 'order of yours', 'orders of yours'));
  if (staff) parts.push(`${n(staff, 'recommended order')} accepted`);
  if (waiting) parts.push(`${n(waiting, 'recommended order')} not accepted (${waiting === 1 ? 'it will not run' : 'they will not run'})`);
  const agenda = world?.agenda ?? [];
  const attend = agenda.filter((m) => state.decisionChoices[m.id] && state.decisionChoices[m.id] !== m.defaultOptionId).length;
  if (attend) parts.push(`you attend ${n(attend, 'meeting')}`);
  else if (agenda.length) parts.push(`your ministers take ${n(agenda.length, 'meeting')}`);
  const text = parts.length ? parts.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'Nothing decided yet: the month runs on its own';
  const against: PlanLine['against'] = [];
  state.pendingDecisions.forEach((d, i) => {
    const sel = crises[i];
    if (sel.kind !== 'cabinet' || !sel.option) return;
    const tag = missionTag(state.missionImpact[d.id]?.[sel.option.id], state.objectiveStatus);
    if (tag?.tone === 'risk') against.push({ id: d.id, kind: 'crisis', label: sel.option.label, goal: tag.text.replace(/^(Hurts|Breaks): /, '') });
  });
  state.pendingActions.forEach((a, i) => {
    if (a.origin === 'staff' && a.preview?.missionWarning) against.push({ id: String(i), kind: 'order', label: a.label, goal: a.preview.missionWarning });
  });
  return { text, against };
}

/** The desk view: Focus on phones and tablets and in months 1 and 2, else the player's choice. */
export function defaultDeskView(world: WorldState | null | undefined, stored: 'focus' | 'full'): 'focus' | 'full' {
  const narrow = typeof window !== 'undefined' && window.innerWidth < 1100;
  if (narrow || (world?.turn ?? 0) < 2) return 'focus';
  return stored;
}

/** The authored situation's first sentence (the lede) and the rest. */
export function splitLede(text: string): [string, string] {
  const m = /^(.+?[.!?])(\s+)(?=[A-Z"'“])/.exec(text);
  if (!m) return [text, ''];
  return [m[1], text.slice(m[0].length)];
}

/** Words the Guide me lede keeps before More (F-02-1: newcomers get fewer words, not more). */
export const GUIDE_LEDE_WORDS = 16;

/**
 * The Guide me lede: at most `max` words, cut at a clause break (comma, colon, semicolon) when one
 * falls in the second half, else at a word, with an ellipsis. `trimmed` says whether More has
 * anything to add from this sentence. Other levels show the authored lede untouched.
 */
export function guideLede(text: string, max = GUIDE_LEDE_WORDS): { short: string; trimmed: boolean } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= max) return { short: text.trim(), trimmed: false };
  const head = words.slice(0, max);
  let cut = -1;
  for (let i = head.length - 1; i >= Math.ceil(max / 2) - 1; i--) {
    if (/[,;:]$/.test(head[i])) {
      cut = i;
      break;
    }
  }
  const kept = cut >= 0 ? head.slice(0, cut + 1) : head;
  return { short: `${kept.join(' ').replace(/[,;:]$/, '')}…`, trimmed: true };
}

/** "Approval about +2 · Iran: relations about -4": the top predicted effects of a proposal (F-02-4). */
export function proposalEffects(a: Pick<PendingAction, 'preview'>, max = 2): string {
  return (a.preview?.effects ?? [])
    .slice(0, max)
    .map((e) => `${e.target && e.target !== 'Global' ? `${e.target}: ` : ''}${e.metric} ${previewDelta(e.delta, e.metric)}`)
    .join(' · ');
}

/**
 * One preview delta through the one formatter (lib/numbers.ts, decision 4.1): a single figure is a
 * forecast, "+5.9" reads "about +6" (growth keeps one decimal, "-0.3%" reads "about −0.3%"); a
 * figure inside words ("+5 to +7", "+0.15 pts") is rounded the same way; words stay words.
 */
export function previewDelta(delta: string, metric = ''): string {
  const unit = /growth/i.test(metric) ? '%/yr' : undefined;
  const t = delta.trim();
  const one = /^([+\-−]?\d+(?:\.\d+)?)(%?)$/.exec(t);
  if (one) {
    const f = fmtForecast(Number(one[1].replace('−', '-')), unit);
    return f.startsWith('about') ? `${f}${one[2]}` : f;
  }
  return t.replace(/([+-]?)(\d+\.\d+)/g, (_x, sign: string, n: string) => {
    const v = shownValue(Number(`${sign === '-' ? '-' : ''}${n}`), unit);
    return `${sign === '+' && v > 0 ? '+' : ''}${isRate(unit) ? v.toFixed(1) : String(v)}`;
  });
}

export const MISSION_SENTENCE_ID = 'mission-sentence';

/** The goal line's month-1 link: back to the desk, scroll to the sentence, focus it and flash it. */
export function showMissionSentence(): void {
  const s = useGameStore.getState();
  if (s.deskMode !== 'desk') s.setDeskMode('desk');
  // Two frames: the desk may mount first when the link is pressed in Map mode
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
    const el = document.getElementById(MISSION_SENTENCE_ID);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
    el.classList.remove('is-flash');
    void el.offsetWidth;
    el.classList.add('is-flash');
  }));
}

// ============================================================================
// Staff picks (RS-005): what Approve all approves, listed next to the button
// ============================================================================

export type StaffPickKind = 'crisis' | 'order' | 'meeting' | 'deputy';

export interface StaffPickItem {
  key: string;
  kind: StaffPickKind;
  /** The crisis or meeting id, or the proposal's index in pendingActions. */
  id: string;
  /** "Crisis answer: Reply via Muscat", "Order: Sanctions on Iran", "Meeting: ...", "Deputy takes: ..." */
  title: string;
  /** The adviser who recommends it ("Foreign Minister"): shown as "Recommended by Foreign Minister". */
  by: string;
  /** What it answers or who proposes it: "Crisis: The January clock". */
  what: string;
  /** What it changes, in words: "Will change: Approval down · Iran's view of you up" (may be empty). */
  change: string;
  /** At most one mission tag (Helps / Hurts / Breaks). */
  tag: MissionTag | null;
  /** Political capital it spends when accepted. */
  cost: number;
  /** False for a proposal that no longer fits the capital or order slots: Approve all leaves it out. */
  fits: boolean;
  /** Why it does not fit (only when fits is false). */
  reason?: string;
  /** The option it picks (crises and meetings). */
  optionId?: string;
}

const changeLine = (words: string[]) => (words.length ? `Will change: ${words.join(' · ')}` : '');

/**
 * Every staff pick waiting for approval, in the order Approve all takes them (pendingApprovals):
 * cabinet picks on crises, staff orders, meetings the staff would attend, meetings a deputy takes,
 * and last any proposal that no longer fits (shown, not counted). Each says what it does and what
 * it changes, so nothing is approved unseen (RS-005).
 */
export function staffPickItems(state: GameState = useGameStore.getState()): StaffPickItem[] {
  const world = state.worldState;
  if (!world) return [];
  const { crises, picks, orders, meetings, deputies } = pendingApprovals();
  const calls = callSet(state);
  const items: StaffPickItem[] = [];
  for (const id of crises) {
    const d = state.pendingDecisions.find((x) => x.id === id);
    if (!d) continue;
    const o = d.options.find((x) => x.id === picks[id]);
    if (!o) continue;
    items.push({
      key: `crisis:${id}`,
      kind: 'crisis',
      id,
      title: `Crisis answer: ${o.label}`,
      by: ADVISOR_NAMES[o.backedBy?.[0] ?? ''] ?? 'Chief of Staff',
      // Truthful (the first-use line says nothing happens until you accept): a crisis answer stands
      what: `Crisis: ${d.title} · goes ahead unless you change it`,
      change: changeLine(effectWords(o).slice(0, 2).map((w) => w.text)),
      tag: missionTag(state.missionImpact[id]?.[o.id], state.objectiveStatus),
      cost: Math.max(0, -(o.effects.pc ?? 0) + answerPrice(state, id, o.id)),
      fits: true,
      optionId: o.id,
    });
  }
  const order = (i: number, fits: boolean) => {
    const a = state.pendingActions[i];
    if (!a) return;
    const cost = pcCost(a.type);
    const who = a.why?.split(':')[0];
    const fx = proposalEffects(a);
    const warn = a.preview?.missionWarning;
    const left = Math.max(0, capitalLeft(state));
    items.push({
      key: `order:${orderKey(a)}`,
      kind: 'order',
      id: String(i),
      title: `Order: ${a.label}`,
      by: who || 'Chief of Staff',
      what: cost ? `Spends ◆ ${cost} if chosen` : 'Free',
      change: fx ? `Will change: ${fx}` : '',
      tag: warn ? { tone: 'risk', text: warn, more: 0 } : missionTag(state.orderImpact[a.label], state.objectiveStatus),
      cost,
      fits,
      ...(fits ? {} : { reason: cost > left ? `Needs ◆ ${cost}, you have ◆ ${left}` : `All ${MAX_ORDERS} orders this month are used` }),
    });
  };
  for (const i of orders) order(i, true);
  const agenda = world.agenda ?? [];
  for (const p of meetings) {
    const m = agenda.find((x) => x.id === p.id);
    const o = m?.options.find((x) => x.id === p.optionId);
    if (!m || !o) continue;
    const cost = Math.max(0, -(o.effects.pc ?? 0) + answerPrice(state, m.id, o.id));
    items.push({
      key: `meeting:${m.id}`,
      kind: 'meeting',
      id: m.id,
      title: `Meeting: ${o.label}`,
      by: ADVISOR_NAMES[meetingAdviser(m)] ?? 'Chief of Staff',
      what: `You attend: ${m.title}${cost ? ` · ◆ ${cost}` : ''}`,
      change: changeLine(effectWords(o).slice(0, 2).map((w) => w.text)),
      tag: missionTag(state.missionImpact[m.id]?.[o.id], state.objectiveStatus),
      cost,
      fits: true,
      optionId: o.id,
    });
  }
  for (const id of deputies) {
    const m = agenda.find((x) => x.id === id);
    if (!m) continue;
    const o = m.options.find((x) => x.id === m.defaultOptionId);
    items.push({
      key: `deputy:${m.id}`,
      kind: 'deputy',
      id: m.id,
      title: `Your ${ADVISOR_NAMES[meetingAdviser(m)] ?? 'Chief of Staff'} takes: ${m.title}`,
      by: 'Chief of Staff',
      what: o ? `Default answer: ${o.label}` : 'Default answer',
      change: o ? changeLine(effectWords(o).slice(0, 2).map((w) => w.text)) : '',
      tag: o ? missionTag(state.missionImpact[m.id]?.[o.id], state.objectiveStatus) : null,
      cost: 0,
      fits: true,
      ...(m.defaultOptionId ? { optionId: m.defaultOptionId } : {}),
    });
  }
  // Proposals Approve all would leave out: still shown, so the list matches the plan
  const counted = new Set(orders);
  state.pendingActions.forEach((a, i) => {
    if (a.proposed && !counted.has(i) && !(calls.moves.has(orderKey(a)) ? state.skipped?.move : state.skipped?.orders)) order(i, false);
  });
  return items;
}

/** "1 crisis answer, 2 orders, 1 meeting": what the Approve button covers (fitting picks only). */
export function staffPicksBreakdown(items: readonly StaffPickItem[]): string {
  const c = (k: StaffPickKind) => items.filter((x) => x.fits && x.kind === k).length;
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const parts: string[] = [];
  if (c('crisis')) parts.push(n(c('crisis'), 'crisis answer', 'crisis answers'));
  if (c('order')) parts.push(n(c('order'), 'order', 'orders'));
  if (c('meeting')) parts.push(n(c('meeting'), 'meeting', 'meetings'));
  if (c('deputy')) parts.push(n(c('deputy'), 'meeting for your ministers', 'meetings for your ministers'));
  return parts.join(', ');
}

/** "Accept all recommended (4)" (glossary approveAll, D-72). */
export function approveLabel(n: number): string {
  return TERMS.approveAll.name.split('{n}').join(String(n));
}

/** The adviser who speaks for a meeting (the desk's "Ask your staff" uses the same rule). */
export function meetingAdviser(m: Pick<Meeting, 'kind' | 'title'>): string {
  if (m.kind === 'CALL' || m.kind === 'VISIT') return 'FOREIGN_MINISTER';
  if (m.kind === 'PRESS') return 'CHIEF_OF_STAFF';
  if (/front|troops/i.test(m.title)) return 'DEFENSE_MINISTER';
  if (/economy/i.test(m.title)) return 'FINANCE_MINISTER';
  if (/unrest/i.test(m.title)) return 'DOMESTIC_ADVISOR';
  if (/intelligence/i.test(m.title)) return 'INTELLIGENCE_CHIEF';
  return 'CHIEF_OF_STAFF';
}

/** Approve one staff pick: the same effect Approve all has on that item. */
export function approveStaffPick(item: Pick<StaffPickItem, 'kind' | 'id' | 'optionId'>): { ok: boolean } {
  if (item.kind === 'order') return approveProposal(Number(item.id));
  const s = useGameStore.getState();
  if (item.kind === 'crisis') {
    // The staff's pick, not the default the crisis sits on while left alone
    const decisionChoices = item.optionId ? { ...s.decisionChoices, [item.id]: item.optionId } : s.decisionChoices;
    useGameStore.setState({ decisionChoices, reviewed: { ...s.reviewed, [item.id]: true } });
    return { ok: true };
  }
  if (!item.optionId) return { ok: false };
  const choices = { ...s.decisionChoices, [item.id]: item.optionId };
  if (item.kind === 'meeting') useGameStore.setState({ decisionChoices: choices, reviewed: { ...s.reviewed, [item.id]: true } });
  else useGameStore.setState({ decisionChoices: choices });
  return { ok: true };
}

/** Change: open the pick on the desk (the crisis card, the order, the meeting). */
export function openStaffPick(item: Pick<StaffPickItem, 'kind' | 'id'>): void {
  const s = useGameStore.getState();
  if (item.kind === 'crisis') {
    s.setFocus({ kind: 'crisis', id: item.id });
    return;
  }
  s.setDeskView('full');
  s.setFocus(item.kind === 'order' ? { kind: 'order', id: item.id } : { kind: 'meeting', id: item.id });
}
