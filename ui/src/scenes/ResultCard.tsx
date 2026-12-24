import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { IconArrowRight, IconChevronDown, IconChevronRight, IconChevronUp, IconLayoutList, IconNews } from '@tabler/icons-react';
import type { ConditionStatus, TurnReport, WorldState } from '../store/gameStore';
import { countryName, useGameStore } from '../store/gameStore';
import { buildPages, yourMoveCard } from '../lib/debrief';
import { STATUS_STAMP } from '../lib/outcome';
import { StatusLine } from './OutcomeCard';
import { monthLabel } from '../lib/format';
import { moodForVerdict } from './kinds';
import { SceneFrame } from './SceneFrame';
import { Stamp } from '../components/game/Stamp';
import { CoachResultLine } from '../components/desk/Coach';
import { Segments } from '../components/desk/Segments';
import { useFitLevel, useLayout } from '../lib/layout';
import { STATE_WORD, goalNow, goalValue, goalsLine, metricWord, stateOf, stepObjective } from '../lib/goals';
import { scoreLine, useScoreWhy } from '../lib/scoreWhy';
import { useModalFocus } from '../lib/useModalFocus';
import { type AfterMonth, readAfterMonth, writeAfterMonth } from '../lib/afterMonth';
import { fmtChange, fmtForecast, fmtLevel, fmtPair, levelChange, splitMonth } from '../lib/numbers';
import { bigFigure, capitalLine, goalOfFigure, type MonthFigure, monthFigures, moveLine, resultArt, resultChips, resultSubject } from '../lib/resultChips';
import './debrief.css';
import './result.css';
import { ExplainText } from '../components/learn/ExplainText';

/**
 * The result card (iteration 5, the agreed prototype's result, words.md section 2): the first
 * screen after Execute, led by the player's own move. Its picture by the move's kind with the
 * status stamp; one plain line in the past tense ("You answered Iran quietly, through Oman.");
 * the status with its cost; one big figure, the month-end value of the fact the move moved (the
 * same figure as the chart, the band and the paper, F-05-93); the voice; the mission line; the
 * capital line. Every other figure is one tap away in All the figures, each fact once, before and
 * after, never a table of decimals. "See everything" opens the debrief, "Read the paper" the
 * Chronicle; at 720x450 and on the phone "Read the paper" sits beside "Next month" in the pinned row.
 */

/** The chart (B2) loads with its own chunk: the end view is only drawn where there is room for it. */
const Chart = lazy(() => import('../components/chart/Chart'));

/** The mission row that moved most (or this month's step), before and after. */
function missionMove(report: TurnReport, status: ConditionStatus[]): { c: ConditionStatus; before: number; i: number } | null {
  const before = report.missionBefore ?? [];
  let best: { c: ConditionStatus; before: number; i: number; d: number } | null = null;
  status.forEach((c, i) => {
    const b = before[i];
    if (c.now === undefined || b === null || b === undefined) return;
    const d = Math.abs(c.now - b);
    const step = report.stepObjective === i ? 0.5 : 0;
    if (!best || d + step > best.d) best = { c, before: b, i, d: d + step };
  });
  if (best) return best;
  const i = report.stepObjective ?? stepObjective(status);
  const c = status[i];
  return c && c.now !== undefined ? { c, before: c.now, i } : null;
}

/** The approval line's split: the player's choices and everything else, each said with "about". */
function splitWords(s: { yours: number; rest: number }): string {
  if (s.rest === 0) return `All from your choices (${fmtForecast(s.yours)}).`;
  if (s.yours === 0) return `None from your choices: everything else ${fmtForecast(s.rest)}.`;
  return `Your choices ${fmtForecast(s.yours)}, everything else ${fmtForecast(s.rest)}.`;
}

/** The capital block of the month's report (engine, B1); absent on saves made before it. */
type CapitalReport = { start: number; spent: number; income: number; earned: Array<{ goal: number; label: string; amount: number }>; lost: number; end: number };

/** One row of All the figures: the fact, before and after, and the change of the shown figures. */
function FigureRow({ f, note }: { f: MonthFigure; note?: string }) {
  const d = levelChange(f.before, f.after, f.unit);
  return (
    <li className={`rc-fig ${f.tone}`} data-figure={f.key}>
      <span className="rc-fig-l">{f.label}</span>
      <span className="rc-fig-v num">{fmtPair(f.before, f.after, f.unit)}</span>
      <em className="rc-fig-d num">{d === 0 ? 'no change' : fmtChange(f.before, f.after, f.unit)}</em>
      {note && <small className="rc-fig-n">{note}</small>}
    </li>
  );
}

export function ResultCard({ report, world, home, onNext, onEverything, onPaper, nextLabel = 'Next month' }: { report: TurnReport; world: WorldState; home: string; onNext: () => void; onEverything: (page?: number) => void; onPaper: () => void; nextLabel?: string }) {
  const status = useGameStore((s) => s.objectiveStatus);
  const pages = useMemo(() => buildPages(report, world), [report, world]);
  const ref = useModalFocus<HTMLDivElement>(true);
  const [after, setAfter] = useState<AfterMonth>(readAfterMonth);
  const nextRef = useRef<HTMLButtonElement>(null);
  // The player's own move leads (F-02-2, QA S2-1): the engine's yourMove, never a front that
  // moved on its own, which gets its own "not from your choice" line below
  const own = useMemo(() => yourMoveCard(report), [report]);
  const card = own ?? pages[0]?.cards[0];
  const move = useMemo(() => moveLine(report), [report]);
  const warHl = report.highlight?.ref === 'war' ? report.wars?.[report.highlight.index] : undefined;
  // A war the player's own answer or order ended is the player's (engine report endedBy), never
  // "not from your choice" (QA re-check, iteration 4: Sign the ceasefire, CO-UKR-MAYA1 month 12)
  const meanwhile = own && warHl && !warHl.endedBy ? warHl : undefined;
  const endedByYou = warHl?.ended && warHl.endedBy ? warHl : undefined;
  const ender = endedByYou?.endedBy;
  const enderIsMove = !!ender && !!report.yourMove && ender.ref === report.yourMove.ref && ender.index === report.yourMove.index;
  const enderLabel = ender ? (ender.ref === 'decision' ? report.decisions[ender.index]?.choice : report.orders[ender.index]?.label) : undefined;
  // One figure for one fact: every figure on the card is the month's own (start to end), each once
  const figures = useMemo(() => monthFigures(report, world), [report, world]);
  const big = useMemo(() => bigFigure(own?.facts ?? [], figures, world), [own, figures, world]);
  const bigGoal = big ? goalOfFigure(big.figure.key, status, world) : null;
  const appr = report.deltas.approval;
  const drift = report.drift?.approval;
  const split = appr && drift !== undefined ? splitMonth(appr.before, appr.after, drift) : null;
  const tension = figures.find((f) => f.key === 'tension');
  const tensionCause = report.causes.find((c) => /tension|nuclear|war|strike|test/i.test(c));
  const worldLine =
    tension && big?.figure.key !== 'tension' && Math.abs(levelChange(tension.before, tension.after)) >= 2
      ? `World tension ${tension.after < tension.before ? 'fell' : 'rose'} from ${fmtLevel(tension.before)} to ${fmtLevel(tension.after)}${tensionCause ? ` (${tensionCause.charAt(0).toLowerCase()}${tensionCause.slice(1).replace(/\.$/, '')})` : ''}.`
      : null;
  const mm = missionMove(report, status);
  // F-04-3: the goal names its direction (your view of them), with the month's move of its own
  // figure; "just under 50%" where the shown figure reaches the need but the goal is not met
  const mmUnit = mm?.c.unit === '%' ? '%' : undefined;
  const mmNow = mm && mm.c.now !== undefined ? `${metricWord(mm.c, world)} ${levelChange(mm.before, goalValue(mm.c, world) ?? mm.c.now) !== 0 ? `${fmtLevel(mm.before, mmUnit)} → ` : ''}${goalNow(mm.c, world)}${mm.c.need !== undefined ? `, needs ${fmtLevel(mm.c.need, mmUnit)}` : ''}` : null;
  const goals = goalsLine(status);
  const capital = capitalLine((report as TurnReport & { capital?: CapitalReport }).capital);
  const followUp = report.followUps?.[0];
  const resolved = report.followUpsResolved?.[0];
  const step = mm && report.stepObjective === mm.i && mm.c.now !== undefined && mm.c.need !== undefined && Math.abs(mm.c.need - mm.c.now) + 2 <= Math.abs(mm.c.need - mm.before);
  const lead = world.newspaper.find((n) => n.relatedCountries.includes(home)) ?? world.newspaper[0];
  const homePage = pages.findIndex((p) => p.key === 'home');
  const also = pages.slice(1).flatMap((p, pi) => p.cards.slice(0, 2).map((c) => ({ c, page: pi + 1 })));
  useEffect(() => nextRef.current?.focus({ preventScroll: true }), []);
  // The card's foot is pinned over its text: the element that actually scrolls the text keeps every
  // Tab stop clear of it, by the foot's measured height plus 8 px (the layout ruling 2.4)
  useLayoutEffect(() => {
    const foot = nextRef.current?.closest('.rc-foot') as HTMLElement | null;
    if (!foot || typeof ResizeObserver === 'undefined') return;
    const scroller = () => {
      for (let el = foot.parentElement; el; el = el.parentElement) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el;
      }
      return null;
    };
    let last: HTMLElement | null = null;
    const set = () => {
      const el = scroller();
      if (last && last !== el) last.style.removeProperty('scroll-padding-bottom');
      if (el) el.style.scrollPaddingBottom = `${Math.ceil(foot.getBoundingClientRect().height) + 8}px`;
      last = el;
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(foot);
    window.addEventListener('resize', set);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', set);
      last?.style.removeProperty('scroll-padding-bottom');
    };
  }, []);
  // The picture: the player's own move by its kind, else the month's picture shared with the paper
  const saveId = useGameStore((s) => s.saveId);
  const scene = useMemo(() => resultArt(report, world, saveId) ?? card?.scene, [report, world, saveId, card?.scene]);
  // Wide screens have the room: All the figures opens at once (design-layout L-12, WP-L2), and folds
  // when the sheet runs out of room (fit level 2); smaller ones keep it one press away
  const L = useLayout();
  const [moreChoice, setMoreChoice] = useState<boolean | null>(null);
  // F-04-6: the card is one screen and its button row never leaves it. When the body is taller than
  // its box the content gives way, one step at a time (result.css [data-fit]), the sheet's own lines
  // last (iteration 5: the figures are one tap away, the voice is the card's): 1 the chips (in See
  // everything), 2 the figures fold behind their toggle unless the player opened them, 3 the quote,
  // the war line and the world line (all in the details and the paper), 4 the body scrolls
  const bodyRef = useRef<HTMLDivElement>(null);
  const fit = useFitLevel(bodyRef, `${world.turn}|${String(moreChoice)}`, 4, [], true);
  const moreOpen = moreChoice ?? (L.width >= 1280 && L.height > 700 && fit < 2);
  const setMoreOpen = (f: (v: boolean) => boolean) => setMoreChoice(f(moreOpen));
  // The chart's end view (the design review 11.3, B4): from 1280 wide on a screen taller than the
  // short rule, the picture column is the chart with the month-end chips, and the move's picture
  // is a print laid on it with its stamp; smaller screens keep the picture alone, as a thumbnail
  const chartView = L.width >= 1280 && L.height > 560;
  const chips = useMemo(() => resultChips(report, world, figures), [report, world, figures]);
  // All the figures: the home figures, tension, the fronts and the score always, a view when its
  // shown figure moved or the move touched it (the rest are in See everything)
  const listed = useMemo(() => {
    const lead = new Set(chips.filter((c) => c.rank === 0).map((c) => c.id.replace(/^result:/, '')));
    // the score has its own line below (with why it moved): one figure for one fact
    return figures.filter((f) => (f.key !== 'score' || !report.score) && (!/^(view|yours):/.test(f.key) || lead.has(f.key) || levelChange(f.before, f.after, f.unit) !== 0));
  }, [figures, chips, report.score]);
  const subject = useMemo(() => resultSubject(report, world, chips), [report, world, chips]);
  const printRef = useRef<HTMLElement>(null);
  const [printW, setPrintW] = useState(0);
  useLayoutEffect(() => {
    const el = printRef.current;
    if (!chartView || !el) return;
    const read = () => setPrintW(el.offsetWidth);
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [chartView]);
  const sentence = move?.line ?? card?.headline ?? 'A quiet month: the world moved on its own.';
  const stamp = own?.status ? STATUS_STAMP[own.status] : undefined;
  return (
    <div ref={ref} className="result-overlay" role="dialog" aria-modal="true" aria-label={`${monthLabel(world.date)}: your month`}>
      <article className={`result-card v-${card?.verdict ?? 'neutral'}`} data-settle="result">
        <div className={`rc-visual${chartView ? ' has-chart' : ''}`} data-result-picture="">
          {chartView && (
            <Suspense fallback={<div className="rc-blank" />}>
              <Chart
                subject={subject}
                phase="result"
                chips={chips}
                insets={{ top: 0, right: 0, bottom: 0, left: printW ? printW + 24 : 0 }}
                plate={{ kicker: monthLabel(world.date), title: 'Where your answers landed' }}
                label={`The month on the chart: ${chips.map((c) => c.text).join(', ') || 'no figure moved'}`}
                className="rc-chart"
              />
            </Suspense>
          )}
          <figure className="rc-print" ref={printRef}>
            {scene ? <SceneFrame kind={scene} home={home} other={card?.country} mood={moodForVerdict(card?.verdict)} size="card" play={false} /> : <div className="rc-blank" />}
            <span className="rc-date num">{monthLabel(world.date)} · Your month</span>
            {stamp && (
              <span className="rc-done" data-result-stamp={own?.status}>
                <Stamp word={stamp} size="lg" delay={200} sound />
              </span>
            )}
          </figure>
          {step && (
            <span className="rc-step">
              <Stamp word="STEP ACHIEVED" ink="good" size="md" delay={600} />
            </span>
          )}
        </div>
        <div className="rc-body" ref={bodyRef} data-fit={fit}>
          {resolved && (
            <p className="rc-remember">
              Remember {resolved.title}? <b>{resolved.headline}</b>
            </p>
          )}
          {move?.kicker ? <span className="rc-kicker">{move.kicker}</span> : !move && <span className="rc-kicker">The month</span>}
          <h2 className="rc-sentence" data-result-line="">
            {sentence}
          </h2>
          {own?.status && <StatusLine status={own.status} reason={own.reason} />}
          {big && (
            <div className={`rc-big ${big.figure.tone === 'bad' ? 'bad' : 'good'}`} data-result-big={big.figure.key}>
              <span className="rc-big-num num">{fmtPair(big.figure.before, big.figure.after, big.figure.unit)}</span>
              <span className="rc-big-label">{big.figure.key.startsWith('own:') ? big.figure.label : `${big.figure.label}, this month`}</span>
              {bigGoal && (
                <span className="rc-big-word">
                  {big.figure.tone === 'bad' ? 'Hurts' : 'Helps'}: {bigGoal.short ?? bigGoal.label}
                </span>
              )}
            </div>
          )}
          {card?.reaction && (
            <blockquote className={`rc-quote t-${card.reaction.tone}`}>
              <p>
                “<ExplainText text={card.reaction.line.replace(/^'|'$/g, '')} where={card.headline} />”
              </p>
              <cite>{card.reaction.who}</cite>
            </blockquote>
          )}
          {meanwhile && (
            <p className="rc-meanwhile" data-result-meanwhile="">
              Not from your choice:{' '}
              {meanwhile.ended
                ? `the war with ${countryName(meanwhile.vs)} is over`
                : meanwhile.frontAfter >= meanwhile.frontBefore
                  ? `your forces gain ground against ${countryName(meanwhile.vs)}`
                  : `${countryName(meanwhile.vs)} pushes your forces back`}{' '}
              (front {fmtPair(meanwhile.frontBefore, meanwhile.frontAfter)}).
            </p>
          )}
          {endedByYou && (
            <p className="rc-meanwhile" data-result-ended-by-you="">
              {enderIsMove || !enderLabel ? 'Your choice' : `Your ${ender?.ref === 'order' ? 'order' : 'answer'} "${enderLabel}"`} ended the war with {countryName(endedByYou.vs)} (front {fmtPair(endedByYou.frontBefore, endedByYou.frontAfter)}).
            </p>
          )}
          {worldLine && <p className="rc-world">{worldLine}</p>}
          {mm && mmNow && (
            <button type="button" className="rc-mission" onClick={() => useGameStore.getState().setDrawer('objective')} data-result-mission="">
              <span>
                <b>Mission{mm.c.short ? ` (${mm.c.short})` : ''}:</b> {mmNow} · <span className={`rc-state st-${stateOf(mm.c)}`}>{STATE_WORD[stateOf(mm.c)]}</span>
                {goals ? <span className="rc-goals"> · {goals}</span> : null}
              </span>
              <Segments status={status} size="lg" />
            </button>
          )}
          {capital && (
            <p className="rc-capital num" data-result-capital="">
              {capital}
            </p>
          )}
          <CoachResultLine />
          <button type="button" className="rc-more-toggle" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} aria-controls="rc-more" data-result-more="">
            {moreOpen ? <IconChevronUp size={16} aria-hidden /> : <IconChevronDown size={16} aria-hidden />} {moreOpen ? 'Fewer figures' : 'All the figures'}
          </button>
          {moreOpen && (
            <div className="rc-more" id="rc-more">
              <ul className="rc-figs" aria-label="All the figures, before and after the month">
                {listed.map((f) => (
                  <FigureRow
                    key={f.key}
                    f={f}
                    note={f.key === 'approval' && split && split.total !== 0 ? splitWords(split) : f.key === 'tension' && tensionCause ? tensionCause : undefined}
                  />
                ))}
              </ul>
              {homePage > 0 && (
                <button type="button" className="link rc-why" onClick={() => onEverything(homePage)}>
                  Why your numbers moved
                </button>
              )}
              {followUp && <p className="rc-later">The outcome of {followUp.title} comes in {Math.max(1, followUp.due - world.turn)} month{followUp.due - world.turn > 1 ? 's' : ''}; we will tell you.</p>}
              {report.score && (
                <p className="rc-score">
                  {scoreLine(report.score)}{' '}
                  <button type="button" className="link" onClick={() => useScoreWhy.getState().show(true)}>
                    Why your score moved
                  </button>
                </p>
              )}
              {lead && (
                <button type="button" className="rc-paper" onClick={onPaper}>
                  <span className="rc-masthead">The World Chronicle</span>
                  <span className="rc-headline">{lead.headline}</span>
                </button>
              )}
              {also.length > 0 && (
                <div className="rc-also" aria-label="Also this month">
                  {also.slice(0, 4).map(({ c, page }) => (
                    <button key={c.key} type="button" className={`rc-chip v-${c.verdict}`} onClick={() => onEverything(page)}>
                      {c.country && !c.headline.includes(countryName(c.country)) ? `${countryName(c.country)}: ` : ''}
                      {c.headline.length > 54 ? `${c.headline.slice(0, 52)}...` : c.headline}
                      <IconChevronRight size={14} aria-hidden />
                    </button>
                  ))}
                </div>
              )}
              <button type="button" className="wc-btn rc-everything" onClick={() => onEverything(0)}>
                <IconLayoutList size={16} aria-hidden /> See everything
              </button>
              <label className="rc-after">
                After each month:
                <select
                  value={after}
                  onChange={(e) => {
                    const v = e.target.value as AfterMonth;
                    setAfter(v);
                    writeAfterMonth(v);
                  }}
                >
                  <option value="result">Result card only</option>
                  <option value="details">Result card and details</option>
                  <option value="everything">Everything</option>
                </select>
              </label>
            </div>
          )}
          <footer className="rc-foot">
            <button type="button" className="wc-btn rc-secondary" onClick={() => onEverything(0)}>
              <IconLayoutList size={16} aria-hidden /> See everything
            </button>
            <button type="button" className="wc-btn rc-read" onClick={onPaper}>
              <IconNews size={16} aria-hidden /> Read the paper
            </button>
            <button ref={nextRef} type="button" className="wc-btn primary rc-next" onClick={onNext}>
              {nextLabel} <IconArrowRight size={17} aria-hidden />
            </button>
          </footer>
        </div>
      </article>
    </div>
  );
}
