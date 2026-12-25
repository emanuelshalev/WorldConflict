import { type CallCard, type DecisionOption, type GameState, type Meeting, type PendingAction, type PendingDecision, type QueueResult, type YourCall, countryName, orderKey, queueOrder, useGameStore } from '../store/gameStore';
import { ADVISOR_NAMES } from './format';
import { type CallSet, PASSED_TEXT, approveAll, cabinetPick, callSet, chiefPick, crisisChoices, defaultAnswer, effectWords, goalName, isPassed, leaveAnswer, leaveText, meetingAdviser, meetingPick, missionTag, passKey, primaryItem, proposalEffects, splitLede } from './month';
import { pcCost } from './actions';
import { goalInSentence } from './goals';
import { keepLine } from './budget';

/**
 * The month as a guided agenda (design-agenda.md 0, round 3; design-layout.md 6). One list, one
 * order, the same words on the desk, in Map mode and on phones: crises, then meetings that matter,
 * then the small meetings in one group, then the recommended orders in one group, then the
 * player's own orders (optional). Every thing ends with a choice (Choose on an answer card) or a
 * deliberate Skip; Choose all recommended is the one shortcut. State is derived from the store
 * (decisionChoices, reviewed, pendingActions) plus `skipped`; nothing is stored twice.
 */

export type AgendaKind = 'crisis' | 'meeting' | 'meetings' | 'orders' | 'move' | 'own';
export type AgendaState = 'todo' | 'decided' | 'skipped' | 'optional';

export interface AgendaItem {
  /** 'crisis:<id>' | 'meeting:<id>' | 'meetings' | 'orders' | 'own' */
  key: string;
  kind: AgendaKind;
  /** "Xi Jinping calls", "Small meetings (2)", "Recommended orders (2)", "Your own orders" */
  title: string;
  /** False for the player's own orders (optional): progress counts only the things that need you. */
  needsYou: boolean;
  state: AgendaState;
  /** The state in words: "To do", "Decided: Joint patrol", "Skipped: your Foreign Minister answers". */
  stateText: string;
  /** What the advisers recommend, in words ("reaffirm the alliance"), while it is still to do. */
  rec?: string;
  decision?: PendingDecision;
  meeting?: Meeting;
  /** The small meetings of the group. */
  meetings?: Meeting[];
  /** Indexes of the recommended orders (pendingActions) of the group. */
  orders?: number[];
  /** "Your call" (D-84): Choose all never decides it; two advisers recommend different answers. */
  call?: boolean;
  /** The engine's call (advice.calls): its cards, adviser names, Guide me line and Skip. */
  yourCall?: YourCall;
  /** A crisis with no answer: what leaving it does (lib/month leaveText, D-85 item 5). */
  leave?: string;
  /**
   * A crisis the player let pass (Background's Let it pass, D-132): set aside like a skip, so it is
   * done, but in its own words wherever it is named: no answer, no effect (setAside).
   */
  passed?: boolean;
}

export interface SkipMeaning {
  /** The Skip card's title: "Skip this call: your Foreign Minister answers". */
  label: string;
  /** Who answers and what they say, with the cost: "She says "We note your concern." Free, but China -3." */
  means: string;
  /** "You can still open the call again before you execute." */
  after: string;
  /** The same without the capital numbers, where the plan's capital line already states them */
  short?: string;
}

const KIND_VERB: Record<Meeting['kind'], string> = { CALL: 'calls', VISIT: 'visits', STAFF: 'meets you', PRESS: 'interviews you' };

/** "Xi Jinping calls", "PM Takaichi visits"; staff meetings and interviews keep their own title. */
export function meetingTitle(m: Meeting): string {
  if (m.kind === 'CALL' || m.kind === 'VISIT') return `${m.speaker} ${KIND_VERB[m.kind]}`;
  return m.title;
}

/** "call", "visit", "meeting", "interview" (Skip wording). */
export function meetingNoun(m: Pick<Meeting, 'kind'>): string {
  return m.kind === 'CALL' ? 'call' : m.kind === 'VISIT' ? 'visit' : m.kind === 'PRESS' ? 'interview' : 'meeting';
}

/** "China -3, approval -2": the numbers an option moves, short (what a skipped meeting costs). */
export function costWords(o: Pick<DecisionOption, 'effects' | 'tensionDelta'> | undefined, max = 3): string[] {
  if (!o) return [];
  const out: Array<{ t: string; a: number }> = [];
  for (const [k, v] of Object.entries(o.effects ?? {})) {
    if (!v) continue;
    const n = `${v > 0 ? '+' : ''}${Math.round(v)}`;
    if (k.startsWith('relations:')) out.push({ t: `${countryName(k.split(':')[1])} ${n}`, a: Math.abs(v) });
    else if (k === 'approval' || k === 'stability' || k === 'legitimacy') out.push({ t: `${k} ${n}`, a: Math.abs(v) });
  }
  if (o.tensionDelta) out.push({ t: `world tension ${o.tensionDelta > 0 ? '+' : ''}${Math.round(o.tensionDelta)}`, a: Math.abs(o.tensionDelta) });
  return out.sort((x, y) => y.a - x.a).slice(0, max).map((x) => x.t);
}

/** "Free, but China -3" / "Free, no effect": a default answer's cost in one phrase. */
export function costPhrase(o: Pick<DecisionOption, 'effects' | 'tensionDelta'> | undefined): string {
  const w = costWords(o);
  const pc = o?.effects?.pc ?? 0;
  const head = pc < 0 ? `Costs ◆ ${-pc}` : 'Free';
  return w.length ? `${head}, but ${w.join(', ')}` : `${head}, no effect`;
}

const hasImpact = (state: GameState, id: string) => Object.values(state.missionImpact[id] ?? {}).some((i) => i.helps.length + i.hurts.length + i.breaks.length + i.bonusHelps.length > 0);

/** The minister who takes a meeting for the player. */
export function ministerFor(m: Pick<Meeting, 'kind' | 'title'>): string {
  return ADVISOR_NAMES[meetingAdviser(m)] ?? 'Chief of Staff';
}

/** Month 1 lists only what needs the player (the crisis and the recommended orders), unless they asked for the rest. */
export function simpleAgenda(state: GameState = useGameStore.getState()): boolean {
  return (state.worldState?.turn ?? 0) < 1 && !state.deskShown;
}

/** The small meetings: no goal at stake and the advisers send a minister (they need no decision). */
export function smallMeetings(state: GameState = useGameStore.getState()): Meeting[] {
  const agenda = state.worldState?.agenda ?? [];
  const deputies = new Set(state.advice?.deputies ?? []);
  // The sequence's one more card is a step of its own, never folded into the group
  const more = state.advice?.sequence?.more;
  const small = agenda.filter((m) => m.id !== more && !hasImpact(state, m.id) && (deputies.has(m.id) || (!state.advice && (m.kind === 'STAFF' || m.kind === 'PRESS'))));
  return small.length >= 2 ? small : [];
}

/** Every thing of the month, in order, with its state (design-agenda 3.1, 0.2). */
export function agendaItems(state: GameState = useGameStore.getState()): AgendaItem[] {
  const world = state.worldState;
  if (!world) return [];
  const items: AgendaItem[] = [];
  const skipped = state.skipped ?? {};
  // 1. Crises: the month's primary first, then by urgency
  const primary = primaryItem(state);
  const rank = (d: PendingDecision) => (primary?.kind === 'crisis' && primary.decision.id === d.id ? 0 : d.urgency === 'EXISTENTIAL' ? 1 : d.urgency === 'URGENT' ? 2 : 3);
  const calls = callSet(state);
  // Calls come first (D-84 R1: the crisis, then the mission move), the routine after
  const crises = [...state.pendingDecisions].sort((a, b) => Number(calls.crises.has(b.id)) - Number(calls.crises.has(a.id)) || rank(a) - rank(b));
  for (const d of crises) {
    const key = `crisis:${d.id}`;
    const cab = cabinetPick(d);
    const call = calls.crises.has(d.id);
    // The answer in choices is what Execute sends: left alone, the crisis's default (decision 4.2),
    // never the cabinet's; on a call the Chief of Staff's pick when they make the calls; none when
    // the player let it pass
    const chosen = d.options.find((o) => o.id === state.decisionChoices[d.id]);
    const decided = !!state.reviewed[d.id] && !!chosen;
    const passed = isPassed(state, d);
    const chief = !state.reviewed[d.id] ? chiefPick(state, d) : undefined;
    const st: AgendaState = decided ? 'decided' : skipped[key] || passed ? 'skipped' : 'todo';
    // What leaving it does, while the player has not answered it (none when the Chief of Staff answers it)
    const leave = decided || chief ? undefined : passed ? PASSED_TEXT : leaveText(d);
    items.push({
      key,
      kind: 'crisis',
      title: d.title,
      needsYou: true,
      state: st,
      stateText:
        st === 'decided'
          ? `Decided: ${chosen?.label ?? ''}`
          : st === 'skipped'
            ? passed
              ? PASSED_TEXT
              : `Skipped. ${leave ?? ''}`.trim()
            : leave
              ? `To do. No answer yet. ${leave}`
              : 'To do',
      // What the advisers recommend: the cabinet's pick; on a call the Chief of Staff's, and only
      // when they make the calls; the player's own answer once chosen
      rec: decided ? chosen?.label : call ? chief?.label : cab.label,
      decision: d,
      call,
      yourCall: calls.byId[d.id],
      leave,
      ...(passed ? { passed: true } : {}),
    });
  }
  pushMove(state, items, calls);
  if (simpleAgenda(state)) {
    pushOrders(state, items, calls.moves);
    return items;
  }
  // 2. Meetings that matter (mission meetings first), 3. the small meetings as one thing
  const small = smallMeetings(state);
  const smallIds = new Set(small.map((m) => m.id));
  const targets = new Set([...(world.objective?.primary ?? []), ...(world.objective?.bonus ?? [])].flatMap((c) => [c.targetId, c.otherId]).filter(Boolean));
  const mRank = (m: Meeting) => (m.withCountry && targets.has(m.withCountry) ? 0 : hasImpact(state, m.id) ? 1 : m.kind === 'CALL' || m.kind === 'VISIT' ? 2 : 3);
  const meetings = (world.agenda ?? []).filter((m) => !smallIds.has(m.id)).sort((a, b) => mRank(a) - mRank(b));
  for (const m of meetings) {
    const key = `meeting:${m.id}`;
    const pick = state.decisionChoices[m.id];
    const rec = meetingPick(m);
    const st: AgendaState = skipped[key] ? 'skipped' : pick ? 'decided' : 'todo';
    const o = m.options.find((x) => x.id === pick);
    const call = calls.meetings.has(m.id);
    items.push({
      call,
      key,
      kind: 'meeting',
      title: meetingTitle(m),
      needsYou: true,
      state: st,
      stateText:
        st === 'skipped' ? `Skipped: your ${ministerFor(m)} answers` : st === 'decided' ? (pick === m.defaultOptionId ? `Decided: your ${ministerFor(m)} takes it` : `Decided: ${o?.label ?? ''}`) : 'To do',
      rec: call ? undefined : rec?.label,
      meeting: m,
    });
  }
  if (small.length) {
    const st: AgendaState = skipped.meetings ? 'skipped' : small.every((m) => state.decisionChoices[m.id]) ? 'decided' : 'todo';
    const all = small.length === 2 ? 'both' : 'all';
    const attended = small.filter((m) => state.decisionChoices[m.id] && state.decisionChoices[m.id] !== m.defaultOptionId);
    items.push({
      key: 'meetings',
      kind: 'meetings',
      title: `Small meetings (${small.length})`,
      needsYou: true,
      state: st,
      stateText:
        st === 'skipped' ? 'Skipped: your ministers take them' : st === 'decided' ? (attended.length ? `Decided: you take ${attended.map(meetingTitle).join(', ')}` : `Decided: your ministers take ${all}`) : 'To do',
      rec: `your ministers take ${all}`,
      meetings: small,
    });
  }
  pushOrders(state, items, calls.moves);
  // 5. The player's own orders: optional
  const committed = state.pendingActions.filter((a) => !a.proposed && a.origin !== 'staff');
  const ideas = state.advice?.suggestions.length ?? 0;
  items.push({
    key: 'own',
    kind: 'own',
    title: 'Your own orders',
    needsYou: false,
    state: skipped.own ? 'skipped' : 'optional',
    stateText: skipped.own
      ? 'Skipped: no more orders this month'
      : committed.length
        ? `Optional · ${committed.length} order${committed.length === 1 ? '' : 's'} of yours, all orders`
        : `Optional · ${ideas} suggestion${ideas === 1 ? '' : 's'}, all orders`,
  });
  return items;
}

/** 4. The recommended orders, as one thing (design-agenda 0.2). */
function pushOrders(state: GameState, items: AgendaItem[], moves: Set<string>): void {
  const idx = state.pendingActions.map((a, i) => ({ a, i })).filter((x) => x.a.origin === 'staff' && !moves.has(orderKey(x.a)));
  if (!idx.length) return;
  const open = idx.filter((x) => x.a.proposed);
  const st: AgendaState = state.skipped?.orders && open.length ? 'skipped' : open.length ? 'todo' : 'decided';
  const chosen = idx.filter((x) => !x.a.proposed);
  items.push({
    key: 'orders',
    kind: 'orders',
    title: `Recommended orders (${idx.length})`,
    needsYou: true,
    state: st,
    stateText: st === 'skipped' ? (chosen.length ? `Skipped: the ${open.length} not chosen ${open.length === 1 ? 'does' : 'do'} not run` : 'Skipped: they do not run') : st === 'decided' ? `Decided: ${chosen.map((x) => x.a.label).join(', ') || 'none run'}` : 'To do',
    rec: open.map((x) => x.a.label).join(', '),
    orders: idx.map((x) => x.i),
  });
}

/**
 * The mission move (D-84 R1 b, F): the engine's move call (advice.calls kind move), its cards the
 * advisers' orders that push a goal plus Hold this month. A card's order is in pendingActions once
 * the player chooses it (or as a proposal when the Chief of Staff makes the calls).
 */
function pushMove(state: GameState, items: AgendaItem[], calls: CallSet): void {
  const mv = calls.move;
  if (!mv) return;
  const idx = state.pendingActions.map((a, i) => ({ a, i })).filter((x) => calls.moves.has(orderKey(x.a)));
  const chosen = idx.filter((x) => !x.a.proposed);
  const st: AgendaState = chosen.length ? 'decided' : state.skipped?.move ? 'skipped' : 'todo';
  const proposed = idx.filter((x) => x.a.proposed);
  items.push({
    key: 'move',
    kind: 'move',
    title: mv.title,
    needsYou: true,
    state: st,
    stateText: st === 'skipped' ? `Skipped: ${mv.skip.label.toLowerCase()}` : st === 'decided' ? `Decided: ${chosen.map((x) => x.a.label).join(', ')}` : 'To do',
    // With the Chief of Staff making the calls the move starts on their pick: their order (a
    // proposal Choose all chooses), or Hold this month when they have none (advice chiefPick null)
    rec: proposed.length ? proposed.map((x) => x.a.label).join(', ') : state.chiefCalls && !mv.chiefPick ? mv.skip.label : undefined,
    orders: idx.map((x) => x.i),
    call: true,
    yourCall: mv,
  });
}

/**
 * The country a thing is about, for the Map mode camera (design-layout L-14, design review
 * DR-INT-5): a crisis's first foreign country (the hotspot's land for Gaza), a meeting's caller,
 * the target of the move's or the recommended orders' first order; the player's own country when
 * nothing names another (a strike at home, an order with no target). Null for Your own orders.
 */
export function mapSubject(item: AgendaItem | undefined, state: GameState = useGameStore.getState()): string | null {
  const me = state.worldState?.playerCountryId ?? null;
  if (!item) return null;
  if (item.decision) return item.decision.affectedCountries.find((id) => id !== me) ?? me;
  if (item.meeting) return item.meeting.withCountry ?? me;
  if (item.kind === 'move') return item.yourCall?.cards.find((c) => c.action?.targetCountryId)?.action?.targetCountryId ?? me;
  if (item.kind === 'orders') return (item.orders ?? []).map((i) => state.pendingActions[i]?.targetCountryId).find(Boolean) ?? me;
  if (item.kind === 'meetings') return item.meetings?.map((m) => m.withCountry).find(Boolean) ?? me;
  return null;
}

/** The calls still open (D-84 R8): listed before Execute. */
export function openCalls(items: readonly AgendaItem[]): AgendaItem[] {
  return items.filter((x) => x.call && x.state === 'todo');
}

/** "1 done, 5 to go" counts (things that need the player). */
export function agendaProgress(items: readonly AgendaItem[]): { done: number; total: number; left: number } {
  const need = items.filter((x) => x.needsYou);
  const done = need.filter((x) => x.state !== 'todo').length;
  return { done, total: need.length, left: need.length - done };
}

/**
 * The thing on screen: the chosen one, else the first step of the month's sequence still to do
 * (its order, D-129), else the first thing still to do, else the first.
 */
export function currentItem(items: readonly AgendaItem[], key: string | null = useGameStore.getState().agendaKey): AgendaItem | undefined {
  const chosen = key ? items.find((x) => x.key === key) : undefined;
  if (chosen) return chosen;
  const steps = monthSteps(items).steps.map((x) => x.item);
  return steps.find((x) => x.state === 'todo') ?? items.find((x) => x.state === 'todo') ?? steps[0] ?? items[0];
}

/** What Skip means for a thing: who answers, what they say, what it costs (design-agenda 0.3, 0.12 D5). */
export function skipMeaning(item: AgendaItem, state: GameState = useGameStore.getState()): SkipMeaning {
  if (item.kind === 'crisis' && item.decision) {
    // Decision 4.2, D-130, D-131: Skip leaves the crisis, and leaving it sends its default (on a
    // call the Chief of Staff's pick when they make the calls), the answer "If you leave it" marks;
    // the same words as the badge and the plan
    const o = leaveAnswer(state, item.decision);
    const by = chiefPick(state, item.decision) ? "the Chief of Staff's answer" : 'its default answer';
    // Short on the card (it sits in the first view at 1024x768, QA4-S2-4): the answer in the label, its cost under it
    return { label: `If you leave it: ${o.label}`, means: `${costPhrase(o)}.`, short: `Execute sends ${by === 'its default answer' ? o.label : `the Chief of Staff's answer, ${o.label}`}.`, after: `You can still ${item.call ? 'make this call' : 'choose'} before you execute.` };
  }
  if (item.kind === 'move') {
    const mv = item.yourCall;
    // The engine's words say no order is given; the numbers are the band's (lib/budget capitalOutlook, DR-INT-2)
    const text = mv?.skip.text ?? 'No move for your mission.';
    return { label: mv?.skip.label ?? 'Hold this month', means: `${text} ${keepLine(state)}`, short: text, after: 'You can still make your move before you execute.' };
  }
  if (item.kind === 'meeting' && item.meeting) {
    const m = item.meeting;
    const o = m.options.find((x) => x.id === m.defaultOptionId);
    const said = o ? `They say "${splitLede(o.label)[0]}". ` : '';
    return { label: `Skip this ${meetingNoun(m)}: your ${ministerFor(m)} answers`, means: `${said}${costPhrase(o)}.`, after: `You can still open the ${meetingNoun(m)} again before you execute.` };
  }
  if (item.kind === 'meetings') return { label: 'Skip: your ministers take them', means: 'Each one gets the usual answer. Free, no effect.', after: 'You can open them again before you execute.' };
  if (item.kind === 'orders') {
    const { open, chosen, pc } = groupOrders(item, state);
    // Some already chosen (Choose all recommended keeps what it can afford): only the rest are skipped
    if (chosen.length) {
      const one = open.length === 1;
      return { label: `Skip the rest: ${one ? 'it does' : 'they do'} not run`, means: `${open.map((a) => a.label).join(', ')} ${one ? 'does' : 'do'} not run${pc ? `, and ${one ? 'its' : 'their'} ◆ ${pc} is not spent` : ''}. The orders you chose still run.`, after: `You can choose ${one ? 'it' : 'them'} before you execute.` };
    }
    return { label: 'Skip: they do not run', means: pc ? `Nothing happens, and their ◆ ${pc} is not spent.` : 'Nothing happens.', after: 'You can choose them before you execute.' };
  }
  return { label: 'No more orders this month', means: 'Unspent political capital carries over (up to ◆ 6).', after: 'You can add orders before you execute.' };
}

/**
 * What Execute does with a thing still to do, in one sentence (design review S2-2, the D84-DESK-TRUTH
 * rule): a call left open says what leaving it does (the leave sentence), a crisis that is not a
 * call runs the answer the desk starts on (the cabinet's, in choices), a meeting is taken by its
 * minister on the default answer, the recommended orders are not given, and no own order means the
 * capital carries over. Never "left to your advisers" or "Recommended": nobody carries out a
 * recommendation the player did not choose.
 */
export function executeMeaning(item: AgendaItem, state: GameState = useGameStore.getState()): string {
  if (item.kind === 'crisis' && item.decision && isPassed(state, item.decision)) return `${PASSED_TEXT}.`;
  if (item.kind === 'crisis' && item.decision) {
    // Left alone it sends its default (D-130), or the Chief of Staff's pick on a call when they make the calls
    const o = leaveAnswer(state, item.decision);
    return `${chiefPick(state, item.decision) ? "The Chief of Staff's answer" : 'Its default answer'} goes: ${o.label}.`;
  }
  if (item.kind === 'move') return skipMeaning(item, state).means;
  if (item.kind === 'meeting' && item.meeting) {
    const m = item.meeting;
    const o = m.options.find((x) => x.id === m.defaultOptionId);
    return `Your ${ministerFor(m)} takes it${o ? `: ${o.label}` : ''}. ${costPhrase(o)}.`;
  }
  if (item.kind === 'meetings') return 'Your ministers take them, each with the usual answer. Free, no effect.';
  if (item.kind === 'orders') {
    const { open, chosen, pc } = groupOrders(item, state);
    // Partly chosen: the chosen ones are in You chose with their capital; this names only the rest
    if (chosen.length) {
      const one = open.length === 1;
      return `Not given unless you choose ${one ? 'it' : 'them'}: ${open.map((a) => a.label).join(', ')}${pc ? ` (${one ? 'its' : 'their'} ◆ ${pc} is not spent)` : ''}.`;
    }
    return `Not given unless you choose them${pc ? ` (their ◆ ${pc} is not spent)` : ''}.`;
  }
  return 'No orders of your own: unspent political capital carries over (up to ◆ 6).';
}

/**
 * One row of "You chose" on the review page (design review DR-INT-7): what it answers (the crisis,
 * meeting or group), the answer or order, what it costs in political capital (the band's rule:
 * the answer's own capital with its D-84 price, an order's PC cost; negative when it gives) and its
 * mission tag or strongest effect.
 */
export interface ReviewRow {
  key: string;
  /** The thing it belongs to (Change opens it), or the own order's index. */
  itemKey: string;
  orderIndex?: number;
  question: string;
  answer: string;
  cost: number;
  detail: string;
  tone?: 'risk' | 'help';
  /** What a mixed answer also helps, in the help colour after a risk detail (QA4-S3-9). */
  also?: string;
}

const capFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** An order group's orders: those still proposed (open), those chosen, and the capital of the open ones. */
export function groupOrders(item: AgendaItem, state: GameState = useGameStore.getState()): { open: PendingAction[]; chosen: PendingAction[]; pc: number } {
  const all = (item.orders ?? []).map((i) => state.pendingActions[i]).filter((a): a is PendingAction => !!a);
  const open = all.filter((a) => a.proposed);
  return { open, chosen: all.filter((a) => !a.proposed), pc: open.reduce((sum, a) => sum + pcCost(a.type), 0) };
}

export function reviewRows(state: GameState = useGameStore.getState()): ReviewRow[] {
  const items = agendaItems(state);
  const price = (id: string, oid: string) => state.advice?.prices?.[id]?.[oid] ?? 0;
  const answerCost = (o: DecisionOption | undefined, id: string, priced: boolean) => (o ? -(o.effects.pc ?? 0) + (priced ? price(id, o.id) : 0) : 0);
  const answerDetail = (id: string, o: DecisionOption | undefined): Pick<ReviewRow, 'detail' | 'tone' | 'also'> => {
    if (!o) return { detail: '' };
    const mt = missionTag(state.missionImpact[id]?.[o.id], state.objectiveStatus);
    if (mt) return { detail: mt.text, tone: mt.tone === 'risk' ? 'risk' : 'help', also: mt.also?.text };
    return { detail: effectWords(o).slice(0, 2).map((w) => w.text).join('. ') };
  };
  const out: ReviewRow[] = [];
  const orderRow = (item: AgendaItem | undefined, question: string, i: number): ReviewRow => {
    const a = state.pendingActions[i];
    const fx = proposalEffects(a);
    return { key: `order-${i}`, itemKey: item?.key ?? 'own', orderIndex: i, question, answer: `Order: ${a.label}`, cost: pcCost(a.type), detail: a.preview?.missionWarning ?? (fx ? `Will change: ${fx}` : ''), tone: a.preview?.missionWarning ? 'risk' : undefined };
  };
  for (const x of items) {
    if (x.kind === 'own') continue;
    // An order group's chosen orders run whatever its state: Choose all recommended keeps what it can
    // afford, so a group can be part chosen, part still to do (F-05-247)
    if (x.kind === 'orders' || x.kind === 'move') {
      for (const i of x.orders ?? []) if (state.pendingActions[i] && !state.pendingActions[i].proposed) out.push(orderRow(x, x.title, i));
      continue;
    }
    if (x.state !== 'decided') continue;
    if (x.kind === 'crisis' && x.decision) {
      const d = x.decision;
      const o = d.options.find((y) => y.id === state.decisionChoices[d.id]);
      out.push({ key: x.key, itemKey: x.key, question: d.title, answer: o?.label ?? '', cost: answerCost(o, d.id, true), ...answerDetail(d.id, o) });
    } else if (x.kind === 'meeting' && x.meeting) {
      const m = x.meeting;
      const o = m.options.find((y) => y.id === state.decisionChoices[m.id]);
      const deputy = o?.id === m.defaultOptionId;
      out.push({ key: x.key, itemKey: x.key, question: x.title, answer: deputy ? `Your ${ministerFor(m)} takes it${o ? `: ${o.label}` : ''}` : (o?.label ?? ''), cost: answerCost(o, m.id, !deputy), ...answerDetail(m.id, o) });
    } else if (x.kind === 'meetings') {
      const cost = (x.meetings ?? []).reduce((s, m) => {
        const o = m.options.find((y) => y.id === state.decisionChoices[m.id]);
        return s + answerCost(o, m.id, !!o && o.id !== m.defaultOptionId);
      }, 0);
      out.push({ key: x.key, itemKey: x.key, question: x.title, answer: capFirst(x.stateText.replace(/^Decided: /, '')), cost, detail: '' });
    }
  }
  state.pendingActions.forEach((a, i) => {
    if (!a.proposed && a.origin !== 'staff') out.push(orderRow(undefined, 'Your own order', i));
  });
  return out;
}

/** "◆ 2", "Free", "Gives ◆ 1": a row's cost in the band's unit. */
export function costLabel(cost: number): string {
  return cost > 0 ? `◆ ${cost}` : cost < 0 ? `Gives ◆ ${-cost}` : 'Free';
}

// ============================================================================
// Acting on the agenda (one way to decide: Choose; one shortcut: Choose all recommended)
// ============================================================================

const unskip = (key: string) => {
  const s = useGameStore.getState();
  if (!s.skipped[key]) return s.skipped;
  const next = { ...s.skipped };
  delete next[key];
  return next;
};

/**
 * The scene on screen, pinned: a month opens with no scene chosen (currentItem shows the first step
 * still to do), so a pick there would let the next one take its place. A pick keeps the scene that
 * was on screen; only Next, Back or Open change it (layout A-6, nothing advances by itself).
 */
function pinned(s: GameState): string | null {
  return s.agendaKey ?? currentItem(agendaItems(s), null)?.key ?? null;
}

/**
 * Choose an answer of a crisis or a meeting. A pick only selects (layout A-6, nothing advances by
 * itself): the scene stays, the focus goes to its Next (Desk useFocusAfterPick), and only Next moves on.
 */
export function chooseAnswer(item: AgendaItem, optionId: string): void {
  const id = item.decision?.id ?? item.meeting?.id;
  if (!id) return;
  const s = useGameStore.getState();
  useGameStore.setState({ decisionChoices: { ...s.decisionChoices, [id]: optionId }, reviewed: { ...s.reviewed, [id]: true }, skipped: unskip(item.key), agendaKey: pinned(s) });
}

/** The small meetings: the ministers take them all, or the player takes one in person. */
export function chooseSmall(item: AgendaItem, attend?: string): void {
  const s = useGameStore.getState();
  const choices = { ...s.decisionChoices };
  const reviewed = { ...s.reviewed };
  for (const m of item.meetings ?? []) {
    const pick = m.id === attend ? meetingPick(m)?.id : m.defaultOptionId;
    if (pick) choices[m.id] = pick;
    if (m.id === attend) reviewed[m.id] = true;
  }
  useGameStore.setState({ decisionChoices: choices, reviewed, skipped: unskip(item.key), agendaKey: pinned(s) });
}

/** Skip a thing on purpose: what happens is named on the Skip card. */
export function skipItem(item: AgendaItem): void {
  const s = useGameStore.getState();
  const choices = { ...s.decisionChoices };
  const reviewed = { ...s.reviewed };
  if (item.decision) {
    // Skip sends what leaving it sends (D-131): its default, or the Chief of Staff's pick on a call
    choices[item.decision.id] = leaveAnswer(s, item.decision).id;
    delete reviewed[item.decision.id];
  }
  for (const m of item.meeting ? [item.meeting] : (item.meetings ?? [])) {
    if (m.defaultOptionId) choices[m.id] = m.defaultOptionId;
    delete reviewed[m.id];
  }
  const skipped = { ...s.skipped, [item.key]: true as const };
  if (item.decision) delete skipped[passKey(item.decision.id)];
  useGameStore.setState({ decisionChoices: choices, reviewed, skipped, agendaKey: pinned(s) });
}

/**
 * Background's "Let it pass" (D-132): the crisis goes with no answer and no effect, which the engine
 * accepts only before its deadline month (lib/month mayPass); the card is then left, as Skip leaves it.
 */
export function letPass(item: AgendaItem): void {
  const d = item.decision;
  if (!d) return;
  const s = useGameStore.getState();
  const reviewed = { ...s.reviewed };
  delete reviewed[d.id];
  const skipped: Record<string, true> = { ...s.skipped, [passKey(d.id)]: true };
  delete skipped[item.key];
  useGameStore.setState({ reviewed, skipped, decisionChoices: crisisChoices({ ...s, reviewed, skipped }, s.decisionChoices, reviewed) });
}

/** Answer a crisis let pass after all: it is back on what leaving it sends, to do again. */
export function undoPass(item: AgendaItem): void {
  const d = item.decision;
  if (!d) return;
  const s = useGameStore.getState();
  const skipped = { ...s.skipped };
  delete skipped[passKey(d.id)];
  // As Undo of a skip: the crisis is open again, where the player answers it
  useGameStore.setState({ skipped, decisionChoices: crisisChoices({ ...s, skipped }, s.decisionChoices), agendaKey: item.key, review: false });
}

/**
 * A thing set aside, in its own words wherever it is named (the Skip card's status, the Plan's
 * slips and its list, the review): skipped, Execute sends what leaving it sends (skipMeaning); let
 * pass, no answer and no effect (D-132), never "Skipped" nor an answer it does not send.
 */
export interface SetAside {
  /** "Skipped" or "Let pass": the state's name (the slip's "press to undo", the list's rows). */
  word: 'Skipped' | 'Let pass';
  /** The status line's lead and the rest: "Skipped." "Execute sends X." / "Let pass:" "no answer, no effect." */
  lead: string;
  status: string;
  /** The slip's answer line. */
  ans: string;
}

export function setAside(item: AgendaItem, state: GameState = useGameStore.getState()): SetAside {
  if (item.passed) return { word: 'Let pass', lead: 'Let pass:', status: 'no answer, no effect.', ans: 'No answer, no effect' };
  const sk = skipMeaning(item, state);
  return { word: 'Skipped', lead: 'Skipped.', status: sk.short ?? sk.means, ans: sk.short ?? sk.label };
}

/** Undo a thing set aside: a skip with Undo, a crisis let pass back to what leaving it sends. */
export function undoSetAside(item: AgendaItem): void {
  if (item.passed) undoPass(item);
  else undoSkip(item);
}

/** The name of a group of things set aside: "Skipped", "Let pass", or "Skipped or let pass". */
export function asideLabel(items: readonly AgendaItem[]): string {
  const p = items.filter((x) => x.passed).length;
  return p === 0 ? 'Skipped' : p === items.length ? 'Let pass' : 'Skipped or let pass';
}

/** Undo a skip: the thing is to do again. */
export function undoSkip(item: AgendaItem): void {
  const s = useGameStore.getState();
  const choices = { ...s.decisionChoices };
  for (const m of item.meeting ? [item.meeting] : (item.meetings ?? [])) delete choices[m.id];
  const skipped = unskip(item.key);
  // A call is open again: on the Chief of Staff's pick when they make the calls, else with no answer
  useGameStore.setState({ decisionChoices: crisisChoices({ ...s, skipped }, choices), skipped, agendaKey: item.key, review: false });
}

/** Choose all recommended (D-73): the recommended answer for every thing still to do (approveAll). */
export function chooseAllRecommended(): void {
  approveAll();
}

/** Open a thing (from the List, the Plan's Open, Back and Next). */
export function openItem(key: string): void {
  const s = useGameStore.getState();
  useGameStore.setState({ agendaKey: key, review: false, listOpen: false, focus: { kind: 'mission' }, deskMode: s.deskMode });
}

/**
 * Every frame a scene scrolls in, by layout: the window (the short screen's page flows), the phone's
 * .game (its scene scrolls inside it), and the scene's own boxes (the desk's panel, Map mode's card,
 * the phone's body), which a focus can scroll even where they show no scroll bar. The desk above 560
 * px tall does not scroll; the sheets and panels over it (Background's sheet, How much?, the capital
 * panel, the dialogs) are made new each time they open.
 */
const SCENE_FRAMES = '.game, [data-region="item"], .desk-panel, .mapcard, .ph-body';

/** A scene or a month opens at its top: every frame it scrolls in back to 0. */
export function sceneToTop(): void {
  if (typeof window === 'undefined') return;
  window.scrollTo(0, 0);
  for (const el of document.querySelectorAll<HTMLElement>(SCENE_FRAMES)) if (el.scrollTop) el.scrollTop = 0;
}

/**
 * Next and Back, one handler for the strip's buttons, the phone's bar and the keys (j, k): open the
 * step, or with no key Check and execute past the last one (D-129), at the top of every frame. A
 * scroll left at an open Background (it stays open from scene to scene) kept the next scene's answers
 * and its focused first answer above the view; the scene's first focus then takes its first answer.
 */
export function goStep(key: string | undefined): void {
  if (key) openItem(key);
  else useGameStore.setState({ review: true, deskMode: 'desk', listOpen: false, focus: { kind: 'mission' } });
  sceneToTop();
}

/**
 * Back, one handler for the strip's button and k: from the review or the desk's order view, the step
 * it was opened from (the review keeps the last step's key, so its step before was two steps back);
 * from a step, the step before; from the first step, nothing.
 */
export function goBack(): void {
  const s = useGameStore.getState();
  const items = agendaItems(s);
  const cur = currentItem(items, s.agendaKey);
  const detail = s.deskMode === 'desk' && (s.focus.kind === 'catalog' || s.focus.kind === 'order' || s.focus.kind === 'suggestions');
  if (s.review || detail) {
    if (cur) goStep(cur.key);
    return;
  }
  const { back } = neighbours(items, cur, s);
  if (back) goStep(back.key);
}

/**
 * The step before and after the current one (Back and Next) in the month's sequence (D-129): Next
 * from the last step is undefined, which means Check and execute (the review); from a thing of the
 * stack or your own orders, Back is the last step and Next the review. No thing of the stack opens
 * by Next: the stack opens only from its count.
 */
export function neighbours(items: readonly AgendaItem[], cur: AgendaItem | undefined, state: GameState = useGameStore.getState()): { back?: AgendaItem; next?: AgendaItem } {
  const walk = monthSteps(items, state).steps.map((x) => x.item);
  const at = cur ? walk.findIndex((x) => x.key === cur.key) : -1;
  if (at < 0) return { back: cur ? walk[walk.length - 1] : undefined, next: cur ? undefined : walk[0] };
  return { back: at > 0 ? walk[at - 1] : undefined, next: walk[at + 1] };
}

/** "If you execute now:" in 1 to 3 plain bullets (design-agenda 0.6): yours, the ministers' with costs, what does not run. */
export function executeNow(state: GameState = useGameStore.getState()): string[] {
  const world = state.worldState;
  if (!world) return [];
  const out: string[] = [];
  // D-84 R8: each open call first, with what skipping it means
  const items = agendaItems(state);
  // A call with an answer the player did not press is on the Chief of Staff's pick (setting on): it runs
  const passed = items.filter((x) => x.kind === 'crisis' && x.decision && isPassed(state, x.decision));
  const callItems = items.filter((x) => x.call && x.state !== 'decided' && !passed.includes(x) && (x.kind === 'move' ? !x.rec || x.state === 'skipped' : !!x.leave));
  for (const c of callItems) out.push(`${c.state === 'skipped' ? `You skipped your call, ${c.title}:` : `Your call, ${c.title}, is open:`} ${(({ short, means }) => short ?? means)(skipMeaning(c, state))}`);
  const chief = items.filter((x) => x.call && x.kind === 'crisis' && x.state !== 'decided' && !x.leave);
  for (const c of chief) out.push(`The Chief of Staff's answer to ${c.title} applies: ${c.rec}.`);
  for (const c of passed) out.push(`${c.title} passes with no answer and no effect.`);
  const callIds = new Set([...callItems, ...chief, ...passed].map((c) => c.decision?.id).filter(Boolean));
  const decided = state.pendingDecisions.filter((d) => state.reviewed[d.id]);
  // Left alone a crisis sends its default (decision 4.2), never the cabinet's recommendation
  const open = state.pendingDecisions.filter((d) => !state.reviewed[d.id] && !callIds.has(d.id));
  if (decided.length === 1) out.push(`Your answer to ${decided[0].title} happens.`);
  else if (decided.length > 1) out.push(`Your answers to ${decided.length} crises happen.`);
  if (open.length) out.push(open.length === 1 ? `${open[0].title} gets its default answer: ${defaultAnswer(open[0]).label}.` : `${open.length} crises get their default answers.`);
  const agenda = world.agenda ?? [];
  const attend = agenda.filter((m) => state.decisionChoices[m.id] && state.decisionChoices[m.id] !== m.defaultOptionId);
  const ministers = agenda.filter((m) => !state.decisionChoices[m.id] || state.decisionChoices[m.id] === m.defaultOptionId);
  if (attend.length) out.push(`You take ${attend.length} meeting${attend.length === 1 ? '' : 's'} yourself.`);
  if (ministers.length) {
    const costs = ministers.flatMap((m) => costWords(m.options.find((o) => o.id === m.defaultOptionId), 1));
    out.push(`Your ministers take ${ministers.length} meeting${ministers.length === 1 ? '' : 's'} for you${costs.length ? `: ${costs.slice(0, 3).join(', ')}` : ', free'}.`);
  }
  const committed = state.pendingActions.filter((a) => !a.proposed);
  const waiting = state.pendingActions.filter((a) => a.proposed);
  if (committed.length) out.push(`${committed.length} order${committed.length === 1 ? ' runs' : 's run'} (◆ ${committed.reduce((s, a) => s + pcCost(a.type), 0)}).`);
  if (waiting.length) {
    const pc = waiting.reduce((s, a) => s + pcCost(a.type), 0);
    out.push(`The ${waiting.length === 1 ? 'recommended order does' : `${waiting.length} recommended orders do`} not run${pc ? ` (their ◆ ${pc} is not spent)` : ''}.`);
  }
  if (!out.length) out.push('Nothing is decided: the month runs on its own.');
  return out.slice(0, Math.max(3, callItems.length + 1));
}

/**
 * The engine's cards of a call (D-84 R4, R5; design review C-2): for each answer, the advisers who
 * recommend it by name (CallCard.advisers, never the authored backedBy), why, its political capital
 * with the mission side's price, and the Chief of Staff's Guide me line. Empty for a crisis that is
 * not a call.
 */
export function callSides(item: AgendaItem, state: GameState = useGameStore.getState()): { cards: Record<string, CallCard>; guide: string; call: YourCall | null } {
  const call = item.yourCall ?? (item.decision ? (callSet(state).byId[item.decision.id] ?? null) : null);
  if (!call) return { cards: {}, guide: '', call: null };
  return { cards: Object.fromEntries(call.cards.map((card) => [card.id, card])), guide: call.guide, call };
}

/**
 * A call card's reason in the desk's sentence case: the engine names goals by their labels ("It moves
 * Voters stay on side."), which read lower case inside a sentence unless they start with a name.
 * A goal label is a whole clause ("voters stay on side"), so "It moves" before it does not read as
 * English: the desk says "It helps your goals: ..." instead (visual review of the month 4 baseline).
 */
export function callWhy(card: Pick<CallCard, 'why' | 'helps' | 'hurts' | 'breaks' | 'bonusHelps'>): string {
  let why = (card.why ?? '').replace(/^It moves /, 'It helps your goals: ');
  for (const g of new Set([...card.helps, ...card.hurts, ...card.breaks, ...card.bonusHelps])) if (g) why = why.split(` ${g}`).join(` ${goalInSentence(g)}`);
  return why;
}

/** "Recommended by your Foreign Minister" / "... by your Foreign Minister and your Chief of Staff". */
export function advisersLine(card: Pick<CallCard, 'advisers'>): string {
  return card.advisers.length ? `Recommended by your ${card.advisers.join(' and your ')}` : '';
}

/**
 * Choose a card of the mission move: its order joins the month as the player's (a proposal the
 * Chief of Staff made is approved), and another move order chosen before it is taken back, so the
 * move is one order. Returns the queue result (a refusal points at its meter, gameStore queueOrder).
 */
export async function chooseMove(item: AgendaItem, card: CallCard): Promise<QueueResult | null> {
  if (!card.action) return null;
  const want = orderKey(card.action);
  const moves = new Set((item.yourCall?.cards ?? []).flatMap((c) => (c.action ? [orderKey(c.action)] : [])));
  // The move is one order: another chosen move order is taken back first (its capital frees up)
  const before = useGameStore.getState().pendingActions;
  const at = pinned(useGameStore.getState());
  useGameStore.setState({ pendingActions: before.filter((a) => orderKey(a) === want || !moves.has(orderKey(a)) || a.proposed), agendaKey: at });
  const res = await queueOrder({ ...card.action, origin: 'staff', why: `${card.advisers[0] ?? 'Chief of Staff'}: ${card.why ?? ''}` });
  if (!res.ok) {
    useGameStore.setState({ pendingActions: before });
    return res;
  }
  useGameStore.setState({ skipped: unskip(item.key) });
  return res;
}

/** Take a chosen move order back: a Chief of Staff proposal is a proposal again, else it is removed. */
export function unchooseMove(card: CallCard): void {
  if (!card.action) return;
  const want = orderKey(card.action);
  const s = useGameStore.getState();
  const chief = new Set((s.chiefCalls ? (s.advice?.chief?.orders ?? []) : []).map((o) => orderKey(o.action)));
  useGameStore.setState({
    pendingActions: s.pendingActions.flatMap((a) => (orderKey(a) !== want ? [a] : chief.has(want) ? [{ ...a, proposed: true }] : [])),
  });
}

/** One scene of the month's sequence: its number on the strip, the chart and the slip. */
export interface MonthStep {
  n: number;
  item: AgendaItem;
  /** The step's name on the strip, whole words, at most three ("Your first move", "Iran calls"). */
  name: string;
  /** The name at 720x450 and on a phone: one word. */
  short: string;
}

const MEETING_STEP: Record<Meeting['kind'], [string, string]> = { CALL: ['calls', 'Call'], VISIT: ['visits', 'Visit'], STAFF: ['Staff meeting', 'Meeting'], PRESS: ['Interview', 'Interview'] };

/** A step name of at most three words: the title when it fits, else the kind of thing. */
function stepName(item: AgendaItem, first: boolean): [string, string] {
  if (item.kind === 'move') return [first ? 'Your first move' : 'Your move', 'Move'];
  const m = item.meeting;
  if (m) {
    const [verb, short] = MEETING_STEP[m.kind];
    if ((m.kind === 'CALL' || m.kind === 'VISIT') && m.withCountry) return [`${countryName(m.withCountry)} ${verb}`.split(' ').length <= 3 ? `${countryName(m.withCountry)} ${verb}` : `A ${short.toLowerCase()}`, short];
    return [verb, short];
  }
  const t = item.title.trim();
  return [t.split(/\s+/).length <= 3 ? t : 'The crisis', 'Crisis'];
}

/**
 * The month's sequence (design review 4.6, month rules S1): the big crisis, the mission move, and
 * at most one more card that is new (a second crisis, else the first meeting that matters); month 1
 * is the crisis and "Your first move" only. Everything else that needs the player is the folded
 * stack ("Your ministers take n more"). Read from the engine's sequence (advice.sequence, D-129),
 * in its order at every size; derived here only for a payload that has none (saved before it).
 */
export function monthSteps(items: readonly AgendaItem[], state: GameState = useGameStore.getState()): { steps: MonthStep[]; rest: AgendaItem[] } {
  const turn = state.worldState?.turn ?? 0;
  const seq = state.advice?.sequence;
  let picked: AgendaItem[] = [];
  let rest: AgendaItem[];
  if (seq) {
    const moveId = state.advice?.calls?.find((c) => c.kind === 'move')?.id ?? 'mission-move';
    const byId = (id: string | null) => (!id ? undefined : id === moveId ? items.find((x) => x.kind === 'move') : items.find((x) => x.decision?.id === id || x.meeting?.id === id));
    picked = [seq.lead, seq.move, seq.more].map(byId).filter((x): x is AgendaItem => !!x);
    // The stack: the things whose crisis, meetings or orders the engine folds (its ids; an order by its label)
    const stack = new Set(seq.stack);
    const inStack = (x: AgendaItem) =>
      x.decision ? stack.has(x.decision.id) : x.meeting ? stack.has(x.meeting.id) : x.kind === 'meetings' ? (x.meetings ?? []).some((m) => stack.has(m.id)) : x.kind === 'orders' ? (x.orders ?? []).some((i) => stack.has(state.pendingActions[i]?.label ?? '')) : false;
    rest = items.filter((x) => !picked.includes(x) && x.needsYou && inStack(x));
  } else {
    const crises = items.filter((x) => x.kind === 'crisis');
    const move = items.find((x) => x.kind === 'move');
    if (crises[0]) picked.push(crises[0]);
    if (move) picked.push(move);
    if (turn > 0) {
      const more = crises[1] ?? items.find((x) => x.kind === 'meeting');
      if (more) picked.push(more);
    }
    const keys = new Set(picked.map((x) => x.key));
    rest = items.filter((x) => !keys.has(x.key) && x.kind !== 'own' && x.needsYou);
  }
  const steps = picked.map((item, i) => {
    const [name, short] = stepName(item, turn === 0);
    return { n: i + 1, item, name, short };
  });
  return { steps, rest };
}

/**
 * Where a thing is in the month's walk: its step's place ("2 of 3"), or 0 when it is not a step
 * (a thing of the stack, your own orders), with the count of steps.
 */
export function stepAt(items: readonly AgendaItem[], cur: AgendaItem | undefined, state: GameState = useGameStore.getState()): { at: number; of: number } {
  const { steps } = monthSteps(items, state);
  return { at: cur ? steps.findIndex((s) => s.item.key === cur.key) + 1 : 0, of: steps.length };
}

/**
 * What the folded stack spends at Execute as it stands (F-05-222): its orders approved (Choose all
 * recommended approves those it can afford, a group stays to do until all are), the answers chosen
 * on its things at the review's own prices, and a thing left alone its ministers' answer (free,
 * unless a crisis's default costs).
 */
export function stackCost(rest: readonly AgendaItem[], state: GameState = useGameStore.getState()): number {
  const rows = reviewRows(state);
  let cost = 0;
  for (const x of rest) {
    if (x.kind === 'orders' || x.kind === 'move') {
      for (const i of x.orders ?? []) {
        const a = state.pendingActions[i];
        if (a && !a.proposed) cost += pcCost(a.type);
      }
    } else if (x.state === 'decided') cost += rows.filter((r) => r.itemKey === x.key).reduce((s, r) => s + r.cost, 0);
    else if (!x.passed) cost += -(ministersAnswer(x, state)?.effects.pc ?? 0);
  }
  return cost;
}

/**
 * The folded stack's line and sentences (design review 4.5, B2-d): left alone it costs nothing
 * ("Your ministers take 4 more · Free"); once answers or orders that cost are chosen on it, the line
 * says what it spends ("4 more · ◆ 3"), never Free (F-05-222); where a minister's free answer hurts a
 * goal, one sentence says so, naming the thing and the goal, so no goal is lost unasked (Sam).
 * `short` is the tight strip's form ("4 more · Free").
 */
export function stackLine(rest: readonly AgendaItem[], state: GameState = useGameStore.getState(), short = false): string {
  if (!rest.length) return '';
  const cost = stackCost(rest, state);
  return cost === 0 && !short ? `Your ministers take ${rest.length} more · Free` : `${rest.length} more · ${costLabel(cost)}`;
}

/** The answer a thing of the stack gets left alone: the one it is on (its default) on a crisis, the default on a meeting. */
function ministersAnswer(item: AgendaItem, state: GameState): DecisionOption | undefined {
  if (item.decision) return item.decision.options.find((o) => o.id === state.decisionChoices[item.decision?.id ?? '']) ?? defaultAnswer(item.decision);
  if (item.meeting) return item.meeting.options.find((o) => o.id === item.meeting?.defaultOptionId);
  return undefined;
}

export function stackSentences(rest: readonly AgendaItem[], state: GameState = useGameStore.getState()): string[] {
  const out: string[] = [];
  for (const it of rest) {
    // A crisis let pass sends nothing, so no minister's answer hurts a goal
    if ((it.state !== 'todo' && it.state !== 'skipped') || it.passed) continue;
    const id = it.decision?.id ?? it.meeting?.id;
    const o = ministersAnswer(it, state);
    if (!id || !o) continue;
    const imp = state.missionImpact[id]?.[o.id];
    const goal = imp?.breaks[0] ?? imp?.hurts[0];
    if (!goal) continue;
    const c = state.objectiveStatus.find((x) => x.label === goal);
    out.push(`On ${it.title}, your ministers' answer hurts ${goalInSentence(c ? goalName(c, c.label) : goal)}.`);
  }
  return out;
}
