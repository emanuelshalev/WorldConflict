import type { ReportFact } from '../store/gameStore';

/**
 * One source for every number the month shows (F-01-3). The engine reports two kinds of facts:
 * month totals (`report.deltas`, `report.tension`: start of the month to now) and the measured
 * effect of one order or answer (its own before and after, taken around that one move). Showing
 * both as "before → after" made the same figure read 74 → 71.1 on a card and 74 → 70 on the
 * tile. So month stats keep their absolute values only in month-level places (tiles, the month
 * line), and a card shows a move's share of them as a signed change ("+1.1 from this").
 * Colour always follows good or bad for the player, never the bare sign.
 *
 * The formatter (iteration 5, the design review 4.1 and 8.3 B4-a): one rule for every figure the
 * player sees. Whole numbers by `Math.round` (the engine's own rounding, so the goal tests the
 * figure shown), a real minus sign, and one decimal only on a rate (growth, a share of the
 * economy) and on the verdict's "So close" gap. Four kinds of figure:
 * - a level, the state at a moment: `fmtLevel` ("54%", "−91");
 * - a change, the difference of two shown levels: `fmtChange` ("+7"), `fmtPair` ("50% → 57%");
 * - a forecast, before Execute: `fmtForecast` ("about +8", "a little up", never "about 0");
 * - a rate: `fmtRate` ("+1.2").
 * One move's own effect after Execute, which has no pair of levels, is `fmtEffect` ("+5").
 */

/** The minus sign every figure uses (U+2212), never the hyphen. */
export const MINUS = '−';

/** Player-wide numbers whose absolute value belongs to the month, not to one move. */
const MONTH_STAT = /^(approval|stability|legitimacy|global tension|world tension|score)$/i;
/** Numbers where a rise is bad for the player when the fact does not say. */
const LOWER_IS_BETTER = /tension|violence|hunger|humanitarian/i;

export type Tone = 'good' | 'bad' | 'flat';

export function isMonthStat(label: string): boolean {
  return MONTH_STAT.test(label.trim());
}

/** A fact the month keeps a total of (start to end, on the result and the chart): a month stat or a view. */
const MONTH_TOTAL = /(^|\s)view of you$|^your view of /i;

/**
 * A card's facts: a fact the month keeps a total of becomes the move's share, said "about +8, from
 * this" (F-05-93: an answer's own before and after for Iran's view read −100 → −92 while the month
 * ended at −91, two figures for one fact); the rest (mobilization, forces) stay as they are.
 */
export function shareFacts(facts: ReportFact[] | undefined): ReportFact[] {
  return (facts ?? []).map((f) => (isMonthStat(f.label) || MONTH_TOTAL.test(f.label.trim()) ? { ...f, share: true } : f));
}

/** Whether a rise in this fact is good for the player. */
export function riseIsGood(f: Pick<ReportFact, 'label' | 'good'>): boolean {
  return f.good ?? !LOWER_IS_BETTER.test(f.label);
}

/** Good, bad or flat for the player: the colour of the chip, the bar and the number alike. */
export function factTone(f: Pick<ReportFact, 'label' | 'good' | 'before' | 'after'>): Tone {
  const d = f.after - f.before;
  if (Math.abs(d) < 0.05) return 'flat';
  return d > 0 === riseIsGood(f) ? 'good' : 'bad';
}

/** A value as every month surface shows it, without its unit sign: whole, a rate with one decimal (`fmtLevel`). */
export function fmtValue(v: number, unit?: string): string {
  return fmtLevel(v, unit === '%' || unit === '$B' ? undefined : unit);
}

/**
 * The change between two values as the reader can check it from the shown numbers: the difference
 * of the rounded values (74 → 70 reads −4, never −3.6 or −3). A share, one move's own effect, is
 * whole too (the design review 4.1): under one half it reads in words (`fmtEffect`).
 */
export function shownDelta(before: number, after: number, unit?: string, share = false): number {
  return share ? shownValue(after - before, unit) : levelChange(before, after, unit);
}

/** A signed whole figure: '+7', '−4', '0' (`fmtSigned`). */
export function signed(n: number): string {
  return fmtSigned(n);
}

/**
 * The month's approval split into your choices and everything else, in whole points that add up
 * to the shown total (74 → 70 is -4: your choices -3, everything else -1).
 */
export function splitMonth(before: number, after: number, drift: number): { total: number; yours: number; rest: number } {
  const total = levelChange(before, after);
  const rest = whole(drift);
  return { total, yours: total - rest, rest };
}

/* ------------------------------------------------------------------------------------------- */
/* The formatter                                                                                */
/* ------------------------------------------------------------------------------------------- */

/** A rate keeps one decimal: growth ("%/yr") and a share of the economy ("% of GDP"). */
export function isRate(unit?: string): boolean {
  return unit === '%/yr' || unit === '% of GDP';
}

/** Rounds to one decimal without a float tail (0.1 + 0.2 reads 0.3) or a negative zero. */
const tenth = (v: number) => Math.round(v * 10) / 10 || 0;
/** `Math.round` without a negative zero. */
const whole = (v: number) => Math.round(v) || 0;

/**
 * The figure the player sees, as a number: whole by `Math.round` (49.5 is 50, the figure the goal
 * tests), one decimal on a rate.
 */
export function shownValue(v: number, unit?: string): number {
  return isRate(unit) ? tenth(v) : whole(v);
}

/** The digits of a shown figure, without its sign: thousands grouped, a rate with one decimal. */
function digits(n: number, unit?: string): string {
  const a = Math.abs(n);
  return isRate(unit) ? a.toFixed(1) : a.toLocaleString('en-US');
}

/** A level, the state at a moment: "54%" (unit "%"), "−91", "$1,204B" (unit "$B"), "3.4" (a rate). */
export function fmtLevel(v: number, unit?: string): string {
  const n = shownValue(v, unit);
  const sign = n < 0 ? MINUS : '';
  if (unit === '$B') return `${sign}$${digits(n, unit)}B`;
  return `${sign}${digits(n, unit)}${unit === '%' ? '%' : ''}`;
}

/** A signed figure: "+7", "−4", "0"; a rate keeps its decimal ("+0.4"). */
export function fmtSigned(n: number, unit?: string): string {
  const v = shownValue(n, unit);
  return `${v > 0 ? '+' : v < 0 ? MINUS : ''}${digits(v, unit)}`;
}

/** The change between two levels as the reader can check it: the difference of the shown figures (74 → 70.4 is −4). */
export function levelChange(before: number, after: number, unit?: string): number {
  const d = shownValue(after, unit) - shownValue(before, unit);
  return isRate(unit) ? tenth(d) : d;
}

/** The change between two levels, signed: "+7", "−4", "0". */
export function fmtChange(before: number, after: number, unit?: string): string {
  return fmtSigned(levelChange(before, after, unit), unit);
}

/** Before and after, the month's two levels of one fact: "50% → 57%", "−100 → −91". */
export function fmtPair(before: number, after: number, unit?: string): string {
  return `${fmtLevel(before, unit)} → ${fmtLevel(after, unit)}`;
}

/** A change too small for its figure in words, "no change" for none, or null when it has a figure. */
function smallWords(d: number, unit?: string): string | null {
  if (!Number.isFinite(d) || d === 0) return 'no change';
  // A change whose shown figure is 0 (Math.round(-0.5) is -0) reads in words, never "about 0"
  if (shownValue(d, unit) === 0) return d > 0 ? 'a little up' : 'a little down';
  return null;
}

/**
 * A forecast, what an answer is expected to do before Execute: "about +8", "about −3". A change
 * under one half reads "a little up" or "a little down", never "about 0" or "+0"; none at all
 * reads "no change". After Execute a figure shows only what happened (`fmtPair`, `fmtEffect`).
 */
export function fmtForecast(d: number, unit?: string): string {
  return smallWords(d, unit) ?? `about ${fmtSigned(d, unit)}`;
}

/**
 * One move's own effect after Execute (a share of a month figure, no pair of levels): "+5",
 * "−3"; under one half "a little up" or "a little down", never "+0".
 */
export function fmtEffect(d: number, unit?: string): string {
  return smallWords(d, unit) ?? fmtSigned(d, unit);
}

/** A rate on its own, signed with one decimal: growth "+1.2", "−0.4", "0.0". */
export function fmtRate(v: number): string {
  return fmtSigned(v, '%/yr');
}

/** The verdict's gap, the one other figure with a decimal: "So close: 55.2 of 56". */
export function fmtGap(v: number): string {
  const n = tenth(v);
  return `${n < 0 ? MINUS : ''}${Math.abs(n).toFixed(1)}`;
}

/**
 * The engine's cost note ("at a cost: Approval -2.4") in the formatter's words: the move's own
 * part of a month figure, whole and said with "about" ("at a cost: approval about −2"), never a
 * decimal or a hyphen for a minus.
 */
export function costWords(why: string): string {
  return why.replace(/at a cost: (.+?) ([+-]?\d+(?:\.\d+)?)(?=$|[.;,])/g, (_m, label: string, n: string) => `at a cost: ${isMonthStat(label) ? label.toLowerCase() : label} ${fmtForecast(Number(n))}`);
}
