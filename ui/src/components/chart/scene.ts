/**
 * The decision scene's layers on the chart (B2): which answer each step of the month draws, and
 * how (preview, the player's pick, else what leaving it sends), and the month's subject. Pure over the store's state.
 */
import { type CallCard, type GameState, countryName, orderKey } from '../../store/gameStore';
import type { AgendaItem, MonthStep } from '../../lib/agenda';
import { isPassed, leaveAnswer } from '../../lib/month';
import { type AnswerLike, chipsFor, marksFor, tensionAnchor } from './marks';
import type { Preview } from './preview';
import type { ChartChip, ChartMark, ChartSubject, MarkStyle } from './types';

const SHORT: Record<string, string> = { USA: 'US', ARE: 'UAE', GBR: 'UK', PSX: 'Palestine', COD: 'DR Congo', CAF: 'CAR', PRK: 'North Korea', KOR: 'South Korea', TWN: 'Taiwan' };
export const chipName = (id: string) => SHORT[id] ?? countryName(id);

/** A move card as an answer: its one order. */
export const cardAnswer = (c: CallCard): AnswerLike => ({ id: c.id, label: c.label, actions: c.action ? [{ type: c.action.type, targetCountryId: c.action.targetCountryId }] : [] });

/** The answer a step draws, and how: the preview, the player's pick, else the default. */
export function stepAnswer(item: AgendaItem, state: GameState, preview: Preview | null): { answer: AnswerLike | null; style: MarkStyle } {
  const d = item.decision ?? item.meeting;
  if (d) {
    if (preview?.key === item.key) {
      const o = d.options.find((x) => x.id === preview.id);
      if (o) return { answer: o, style: 'pre' };
    }
    const chosen = state.decisionChoices[d.id];
    if (chosen && state.reviewed[d.id]) return { answer: d.options.find((x) => x.id === chosen) ?? null, style: 'mine' };
    if (item.decision) {
      // Left alone a crisis sends what Execute sends (D-130): its default, or the Chief of Staff's
      // answer on a call; let pass, it sends nothing, so nothing is drawn
      if (isPassed(state, item.decision)) return { answer: null, style: 'pen' };
      return { answer: d.options.find((x) => x.id === chosen) ?? leaveAnswer(state, item.decision), style: 'pen' };
    }
    const def = d.options.find((x) => x.id === (d.defaultOptionId ?? chosen));
    return { answer: def ?? null, style: 'pen' };
  }
  if (item.kind === 'move' && item.yourCall) {
    const cards = item.yourCall.cards.filter((c) => c.action);
    if (preview?.key === item.key) {
      const c = cards.find((x) => x.id === preview.id);
      if (c) return { answer: cardAnswer(c), style: 'pre' };
    }
    const mine = new Set(state.pendingActions.filter((a) => !a.proposed).map((a) => orderKey(a)));
    const c = cards.find((x) => x.action && mine.has(orderKey(x.action)));
    // Left alone the move sends no order: nothing to draw
    return c ? { answer: cardAnswer(c), style: 'mine' } : { answer: null, style: 'pen' };
  }
  return { answer: null, style: 'pen' };
}

/** The subject of the month: the steps' countries, the player's wars, the flashpoint's places. */
export function monthSubject(steps: MonthStep[], state: GameState): ChartSubject | null {
  const w = state.worldState;
  if (!w) return null;
  const home = w.playerCountryId;
  const ids = new Set<string>();
  for (const s of steps) {
    for (const c of s.item.decision?.affectedCountries ?? []) ids.add(c);
    if (s.item.meeting?.withCountry) ids.add(s.item.meeting.withCountry);
    for (const c of s.item.yourCall?.cards ?? []) if (c.action?.targetCountryId) ids.add(c.action.targetCountryId);
  }
  const war = w.countries.find((c) => c.id === home)?.atWarWith ?? [];
  if (!ids.size) for (const c of war) ids.add(c);
  ids.add(home);
  const first = steps[0]?.item.decision;
  return {
    home,
    countries: [...ids],
    war,
    flashpoint: w.flashpointId ?? undefined,
    pin: first && w.flashpointId ? { at: tensionAnchor(w.flashpointId, first.affectedCountries, home), label: first.title } : undefined,
  };
}

/** The marks and chips of every step, the step on screen first. */
export function sceneLayers(steps: MonthStep[], cur: AgendaItem | undefined, state: GameState, preview: Preview | null, small: boolean): { marks: ChartMark[]; chips: ChartChip[] } {
  const w = state.worldState;
  const marks: ChartMark[] = [];
  const chips: ChartChip[] = [];
  if (!w) return { marks, chips };
  const subject = monthSubject(steps, state);
  const ctx = { home: w.playerCountryId, flashpoint: w.flashpointId ?? undefined, name: chipName, tensionAt: tensionAnchor(w.flashpointId ?? undefined, subject?.countries ?? [], w.playerCountryId) };
  for (const s of steps) {
    const { answer, style } = stepAnswer(s.item, state, preview);
    if (!answer) continue;
    marks.push(...marksFor(answer, s.n, style, ctx));
    const here = s.item.key === cur?.key;
    if (here || (style === 'mine' && !small)) chips.push(...chipsFor(answer, s.n, style, ctx, here ? 0 : s.n));
  }
  return { marks, chips };
}

