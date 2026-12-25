import type { ConditionStatus, ReportFact, TurnReport, WorldState } from '../store/gameStore';
import type { SceneKind } from '../scenes/kinds';
import type { ChartChip, ChartSubject } from '../components/chart/types';
import { yourMoveCard } from './debrief';
import { monthScene } from './monthArt';
import { factTone, fmtPair, levelChange, type Tone } from './numbers';

/**
 * One figure for one fact after Execute (layout section 6, the design review 4.1 and 8.5): the
 * result card, the chart's end view, All the figures and the paper read the month's own figures,
 * start of the month to its end, each fact once. An answer's own measured before and after (its
 * facts, taken around that one move) is never shown as a second pair of levels for the same fact
 * (F-05-93: the Oman answer read Iran's view −100 → −92 while the month ended at −91); it shows
 * only as the move's part of the change, said with "about". Pure: everything comes from the report.
 */

/** Where a figure hangs on the chart: a country, or the player's own (home) list. */
export type FigureAnchor = { country: string } | { home: true };

export interface MonthFigure {
  /** approval, stability, legitimacy, tension, score, view:IRN (their view of you), yours:IRN, front:IRN */
  key: string;
  /** The fact in words: "Approval", "Iran's view of you", "The front with Iran". */
  label: string;
  /** The chip's words, shorter: "Iran's view". */
  short: string;
  before: number;
  after: number;
  unit?: '%';
  tone: Tone;
  at: FigureAnchor;
}

type Names = Pick<WorldState, 'countries' | 'playerCountryId'>;

const nameOf = (w: Names, id: string) => w.countries.find((c) => c.id === id)?.name ?? id;
const possessive = (n: string) => (/s$/i.test(n) ? `${n}'` : `${n}'s`);
const bare = (s: string) => s.trim().toLowerCase().replace(/^the\s+/, '');

/**
 * Every figure of the month, each fact once: approval, stability and legitimacy, each country's
 * view of you once (your own view of a country only where it has no row of theirs), world tension,
 * each front and the score. The month-end value is the one the state band shows.
 */
export function monthFigures(report: TurnReport, world: Names & Pick<WorldState, 'globalTension'>): MonthFigure[] {
  const out: MonthFigure[] = [];
  const home = { home: true } as const;
  const push = (f: Omit<MonthFigure, 'tone'>, good?: boolean) => out.push({ ...f, tone: factTone({ label: f.label, before: f.before, after: f.after, good }) });
  const stat = (k: string, label: string) => {
    const d = report.deltas[k];
    if (d) push({ key: k, label, short: label, before: d.before, after: d.after, unit: '%', at: home }, true);
  };
  stat('approval', 'Approval');
  stat('stability', 'Stability');
  stat('legitimacy', 'Legitimacy');
  const seen = new Set<string>();
  for (const r of report.relations ?? []) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const n = possessive(nameOf(world, r.id));
    push({ key: `view:${r.id}`, label: `${n} view of you`, short: `${n} view`, before: r.before, after: r.after, at: { country: r.id } }, true);
  }
  for (const r of report.yourView ?? []) {
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const n = nameOf(world, r.id);
    push({ key: `yours:${r.id}`, label: `Your view of ${n}`, short: `Your view of ${n}`, before: r.before, after: r.after, at: { country: r.id } }, true);
  }
  if (report.tension) push({ key: 'tension', label: 'World tension', short: 'World tension', before: report.tension.before, after: world.globalTension, at: home }, false);
  for (const w of report.wars ?? []) {
    const n = nameOf(world, w.vs);
    push({ key: `front:${w.vs}`, label: `The front with ${n}`, short: `Front with ${n}`, before: w.frontBefore, after: w.frontAfter, at: { country: w.vs } }, true);
  }
  const score = report.deltas.score;
  if (score) push({ key: 'score', label: 'Score', short: 'Score', before: score.before, after: score.after, at: home }, true);
  return out;
}

/** The country a fact's label names ("Iran's view of you", "Your view of Iran"), by its name. */
function countryIn(label: string, world: Names, re: RegExp): string | undefined {
  const m = re.exec(label);
  if (!m) return undefined;
  const want = bare(m[1].replace(/'s?$/, ''));
  return world.countries.find((c) => bare(c.name) === want || bare(possessive(c.name)) === bare(m[1]))?.id;
}

/**
 * A move's own fact as the same fact at the month's end (F-05-93), or null when the month keeps no
 * total of it (mobilization, troops, a country's forces): then the move's own pair is the only
 * figure of that fact and may show as it is.
 */
export function monthEndOf(f: Pick<ReportFact, 'label'>, figures: MonthFigure[], world: Names): MonthFigure | null {
  const by = (key: string) => figures.find((x) => x.key === key) ?? null;
  const label = f.label.replace(/\s+this month$/, '').replace(/, from (this|your).*$/, '');
  if (/^approval$/i.test(label)) return by('approval');
  if (/^stability( at home)?$/i.test(label)) return by('stability');
  if (/^legitimacy$/i.test(label)) return by('legitimacy');
  if (/^(global|world) tension$/i.test(label)) return by('tension');
  if (/^score$/i.test(label)) return by('score');
  const theirs = countryIn(label, world, /^(.+?)'s? view of you$/i) ?? countryIn(label, world, /^(.+?) view of you$/i);
  if (theirs) return by(`view:${theirs}`);
  const yours = countryIn(label, world, /^your view of (.+)$/i);
  if (yours) return by(`yours:${yours}`) ?? by(`view:${yours}`);
  if (/^front/i.test(label)) {
    const fronts = figures.filter((x) => x.key.startsWith('front:'));
    return fronts.length === 1 ? fronts[0] : null;
  }
  return null;
}

/** A figure in words for the card and the chart: "Iran's view −100 → −91". */
export function figureText(f: MonthFigure, short = true): string {
  return `${short ? f.short : f.label} ${fmtPair(f.before, f.after, f.unit)}`;
}

/**
 * The chart's chips after Execute: only what happened, the month-end figures, each fact once
 * (design review 4.1: "−100 → −91", never a forecast and never the answer's own pair). The facts
 * the player's own move touched come first, then the home figures, then the rest; a figure whose
 * shown value did not move stays in All the figures, not on the chart.
 */
export function resultChips(report: TurnReport, world: Names & Pick<WorldState, 'globalTension'>, figures = monthFigures(report, world)): ChartChip[] {
  const own = yourMoveCard(report);
  const lead = new Set((own?.facts ?? []).map((f) => monthEndOf(f, figures, world)?.key).filter((k): k is string => !!k));
  return figures
    .filter((f) => lead.has(f.key) || levelChange(f.before, f.after, f.unit) !== 0)
    .filter((f) => f.key !== 'score')
    .map((f) => ({
      id: `result:${f.key}`,
      at: f.at,
      text: figureText(f),
      tone: f.tone === 'good' ? ('up' as const) : f.tone === 'bad' ? ('dn' as const) : ('flat' as const),
      style: 'done' as const,
      rank: lead.has(f.key) ? 0 : 'home' in f.at ? 1 : 2,
    }))
    .sort((a, b) => a.rank - b.rank);
}

/**
 * The chart's subject for the end view: the player's country, the country the move was about, the
 * countries at war with the player and those of the chips the move leads (outlined and framed, so
 * the camera frames the month's region, not the world), the wars hatched, the flashpoint's places.
 */
export function resultSubject(report: TurnReport, world: Pick<WorldState, 'countries' | 'playerCountryId' | 'flashpointId'>, chips: ChartChip[]): ChartSubject {
  const home = world.playerCountryId;
  const own = yourMoveCard(report);
  const me = world.countries.find((c) => c.id === home);
  const war = me?.atWarWith ?? [];
  const ids = new Set<string>([home]);
  if (own?.country) ids.add(own.country);
  for (const id of war) ids.add(id);
  for (const c of chips) if (c.rank === 0 && 'country' in c.at) ids.add(c.at.country);
  return {
    home,
    countries: [...ids].slice(0, 5),
    war,
    ...(world.flashpointId ? { flashpoint: world.flashpointId } : {}),
  };
}

/**
 * The result's big figure: the fact the player's own move moved most in its favour (else its
 * cost), told by its month-end figure when the month keeps one (F-05-93). The move's own size
 * stays in the status line, said with "about".
 */
export function bigFigure(facts: ReportFact[], figures: MonthFigure[], world: Names): { figure: MonthFigure; own: ReportFact } | null {
  const moved = facts.filter((f) => f.unit !== '◆' && Math.abs(f.after - f.before) >= 0.5);
  const pick = moved.find((f) => factTone(f) === 'good') ?? moved[0];
  if (!pick) return null;
  const end = monthEndOf(pick, figures, world);
  const label = pick.label.replace(/\s+this month$/, '');
  const figure: MonthFigure = end ?? { key: `own:${label}`, label, short: label, before: pick.before, after: pick.after, unit: pick.unit === '%' ? '%' : undefined, tone: factTone(pick), at: { home: true } };
  return { figure, own: pick };
}

/**
 * The result's picture (design review 11.3, B4): the player's own move by its kind (the scene of
 * the answer or the order, `scenes/kinds.ts`), else the month's picture shared with the paper.
 */
export function resultArt(report: TurnReport, world: WorldState, saveId: string | null): SceneKind | undefined {
  return yourMoveCard(report)?.scene ?? monthScene(report, world, saveId);
}

/**
 * The result's first line, led by the player's own move (words.md section 2, the design review
 * 8.3 B4-c): the engine's "You ..." line in the past tense when the answer or the order has one,
 * with the kicker "You chose: {label}" ("You ordered" for an order); else "You chose: {label}." and
 * no kicker. An answer left to run by default reads "Left open: {label}.", never "You chose". Null
 * when the month had no move of the player's.
 */
export function moveLine(report: TurnReport): { line: string; kicker: string | null; left: boolean } | null {
  const h = report.highlight;
  const ref = report.yourMove ?? (h && h.ref !== 'war' ? { ref: h.ref, index: h.index } : undefined);
  if (!ref) return null;
  const item = ref.ref === 'decision' ? report.decisions[ref.index] : report.orders[ref.index];
  if (!item) return null;
  const raw = 'choice' in item ? item.choice : item.label;
  const left = /\(no decision taken\)\s*$/.test(raw);
  const label = raw.replace(/\s*\((no decision taken|you did not attend)\)\s*$/, '').trim().replace(/[.\s]+$/, '');
  // The engine's line for this answer or order (B1, the move leads); missing on older saves
  const you = (item as { you?: string }).you?.trim();
  if (left) return { line: `Left open: ${label}.`, kicker: null, left };
  if (you) return { line: /[.!?]$/.test(you) ? you : `${you}.`, kicker: `You ${ref.ref === 'order' ? 'ordered' : 'chose'}: ${label}`, left };
  return { line: `You ${ref.ref === 'order' ? 'ordered' : 'chose'}: ${label}.`, kicker: null, left };
}

/** The month's political capital in one line: "◆ 1 left. Next month +3, and +1: goal met." */
export function capitalLine(c: { start: number; spent: number; income: number; earned: Array<{ amount: number }>; lost: number } | undefined): string | null {
  if (!c) return null;
  const earned = c.earned.reduce((s, e) => s + e.amount, 0);
  const goal = earned ? `, and +${earned}: ${c.earned.length > 1 ? 'goals met' : 'goal met'}` : '';
  const lost = c.lost ? ` (${c.lost} lost: more than you can hold)` : '';
  return `◆ ${Math.max(0, c.start - c.spent)} left. Next month +${c.income}${goal}${lost}.`;
}

/**
 * The goal word beside the big figure ("Helps: Voters stay on side"): the goal the figure counts for,
 * told by the answer's own effect on it, never by the whole month's change, which other answers and
 * the drift move too. When the month went the other way from the answer's own effect, it says
 * nothing, so it never contradicts the tag the player chose on (F-05-214).
 */
export function goalWord(big: { figure: MonthFigure; own: ReportFact }, status: ConditionStatus[], world: Pick<WorldState, 'objective'>): { word: 'Helps' | 'Hurts'; goal: ConditionStatus } | null {
  const goal = goalOfFigure(big.figure.key, status, world);
  const own = factTone(big.own);
  if (!goal || own === 'flat' || big.figure.tone !== own) return null;
  return { word: own === 'bad' ? 'Hurts' : 'Helps', goal };
}

/**
 * The mission goal a month figure counts for (its short name goes beside the big figure, "Helps:
 * Voters stay on side"), or null. A relation goal is judged on your view of the country (F-04-3),
 * never on their view of you; the front goal on the front with it.
 */
export function goalOfFigure(key: string, status: ConditionStatus[], world: Pick<WorldState, 'objective'>): ConditionStatus | null {
  const conds = [...(world.objective?.primary ?? []), ...(world.objective?.bonus ?? [])];
  for (const c of status) {
    if (c.now === undefined) continue;
    const cond = conds.find((x) => x.label === c.label);
    if (c.unit === '%' && cond?.kind === 'STAT_MIN' && (cond.stat ?? 'approval') === key) return c;
    if (c.unit === 'view' && cond?.targetId && key === `yours:${cond.targetId}`) return c;
    if (c.unit === 'front' && cond?.targetId && key === `front:${cond.targetId}`) return c;
    if (c.unit === 'score' && key === 'score') return c;
  }
  return null;
}
