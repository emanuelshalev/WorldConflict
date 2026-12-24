import { useEffect, useRef, useState } from 'react';
import { IconArrowDown, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useGameStore } from '../../store/gameStore';
import { agendaItems, currentItem, neighbours, openItem } from '../../lib/agenda';
import { Thing } from './YourMove';
import { ReviewPage } from './ReviewPage';
import { AgendaList } from './AgendaList';
import { Detail } from './Detail';
import { ExecuteButton } from './Plan';
import { executeNow } from '../../lib/agenda';
import { StageChart } from './StageChart';
import { CoachBubble } from './Coach';
import { useBandLevel } from './useBandLevel';

/**
 * Phones (design-layout L-15, design-agenda 0.1, the layout ruling 2.1 and 2.2): their own tree, one
 * thing per screen, in Desk and Map mode. The pinned top is the state band's two lines (the month,
 * capital, State; the Mission button and the step button); the thing scrolls with the page; the
 * pinned bottom is one row, Back and Next, and on the review screen the consequence line and
 * Execute. Under 390x700 a cue counts the answers below the fold. No inner scroll regions.
 */

/** How many answer cards are below the fold or under the bottom bar (the cue's count, AC-L5). */
function useBelow(dep: unknown): { n: number; skip: boolean; first: HTMLElement | null; badgeBelow: boolean } {
  const [state, set] = useState<{ n: number; skip: boolean; first: HTMLElement | null; badgeBelow: boolean }>({ n: 0, skip: false, first: null, badgeBelow: false });
  useEffect(() => {
    const scroller = document.querySelector('.game');
    const measure = () => {
      const bar = document.querySelector('.ph-bottom')?.getBoundingClientRect();
      const limit = bar ? bar.top : window.innerHeight;
      const cards = [...document.querySelectorAll<HTMLElement>('.ph-body .thing .opt')];
      const hidden = cards.filter((c) => c.getBoundingClientRect().bottom > limit + 1);
      // The crisis sentence (what Execute does with it) still below the fold: the bar says it (D-85)
      // The leave line keys on the Skip card, which carries the same words (the layout ruling 2.2)
      // Measured against the bar without that line: against its own top, a Skip card the line itself
      // covered would keep it there (a bar grown while the band was still giving way stayed grown)
      const skipCard = document.querySelector<HTMLElement>('.ph-body .thing .skipopt');
      const leave = document.querySelector('.ph-bottom .ph-leave')?.getBoundingClientRect();
      const badgeBelow = !!skipCard && skipCard.getBoundingClientRect().bottom > limit + (leave ? leave.height : 0) + 1;
      set({ n: hidden.length, skip: hidden.some((c) => c.classList.contains('skipopt')), first: hidden[0] ?? null, badgeBelow });
    };
    measure();
    const t = window.setTimeout(measure, 400);
    scroller?.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    // The band giving way moves the cards up without a scroll or a resize of the window
    const section = document.querySelector('.phone-month, .map-month.is-phone');
    const ro = typeof ResizeObserver !== 'undefined' && section ? new ResizeObserver(measure) : null;
    if (ro && section) ro.observe(section);
    return () => {
      ro?.disconnect();
      window.clearTimeout(t);
      scroller?.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [dep]);
  return state;
}

/**
 * The sticky top and the bottom bar lie over the page's list: their heights reach the page scroller
 * as scroll-padding-top and --cover-bottom (layout.css), so an order's confirmation brought into view
 * ends between them, never under Next or Execute (DR-OC-4; the desk's command bar did this before
 * the phone tree). The top grows when the State sheet opens, so both are watched.
 */
function useCoverHeights() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = ref.current;
    if (!bar || typeof ResizeObserver === 'undefined') return;
    const top = document.querySelector<HTMLElement>('.game-top');
    const root = document.documentElement;
    const set = () => {
      root.style.setProperty('--ph-bottom-h', `${Math.ceil(bar.getBoundingClientRect().height)}px`);
      root.style.setProperty('--ph-top-h', `${Math.ceil(top?.getBoundingClientRect().height ?? 0)}px`);
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(bar);
    if (top) ro.observe(top);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--ph-bottom-h');
      root.style.removeProperty('--ph-top-h');
    };
  }, []);
  return ref;
}

export function PhoneBottom({ map = false }: { map?: boolean }) {
  const barRef = useCoverHeights();
  const agendaKey = useGameStore((s) => s.agendaKey);
  const review = useGameStore((s) => s.review);
  useGameStore((s) => s.decisionChoices);
  useGameStore((s) => s.reviewed);
  useGameStore((s) => s.skipped);
  useGameStore((s) => s.pendingActions);
  const items = agendaItems();
  const cur = currentItem(items, agendaKey);
  const { next, back } = neighbours(items, cur);
  const below = useBelow(`${agendaKey}|${review}|${map}`);
  const answers = below.n - (below.skip ? 1 : 0);
  // The cue only on phones smaller than 390x700: from there the budget leaves it nothing to cue
  const small = typeof window !== 'undefined' && (window.innerWidth < 390 || window.innerHeight < 700);
  const cue = below.n > 0 && !review && small ? `${answers > 0 ? `${answers} more answer${answers === 1 ? '' : 's'}${below.skip ? ' and Skip' : ''}` : 'Skip'} below` : '';
  // The bar's Next is the phone's one Next (the integrated review): the scene it opens takes the
  // focus on its first answer, as a scene arriving does (the bar's button would keep it otherwise)
  const go = (key: string) => {
    openItem(key);
    document.querySelector('.game')?.scrollTo({ top: 0 });
    requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector<HTMLElement>('.ph-body [data-region="answers"] .opt:not(:disabled)')?.focus({ preventScroll: true })));
  };
  return (
    <div className="ph-bottom" ref={barRef} data-region="plan" data-form="sheet">
      {/* Month 1 on a phone: the open call's leave sentence is below the first screen, so the bar
          carries it until the badge itself is in view (D-85 item 5, the same words: leaveText) */}
      {!review && below.badgeBelow && cur?.leave && (
        <p className="ph-leave" data-leave="">
          No answer yet. {cur.leave}.
        </p>
      )}
      {cue && (
        <button type="button" className="wc-btn small ph-below" onClick={() => below.first?.scrollIntoView({ block: 'center', behavior: 'smooth' })} data-below-cue="">
          {cue} <IconArrowDown size={15} aria-hidden />
        </button>
      )}
      {/* Step 3 on the phone: Execute is the next action only on the review screen, in both
          modes, so the tip stands in the bar above it (CA, DR-OC-5; RS-008-2) */}
      {review && <CoachBubble step="execute" place="inline" />}
      {review && (
        <p className="ph-conseq">
          <b>If you execute now:</b> {executeNow()[0]}
        </p>
      )}
      {/* One row: Back (its arrow, the word its name) and Next, or Execute on the review screen */}
      <div className="ph-row">
        <button type="button" className="wc-btn ph-back" disabled={!back && !review} onClick={() => (review ? useGameStore.setState({ review: false }) : back && go(back.key))} aria-label="Back" title="Back">
          <IconChevronLeft size={20} aria-hidden />
        </button>
        {review ? (
          <ExecuteButton />
        ) : next ? (
          <button type="button" className="wc-btn big ph-next" onClick={() => go(next.key)}>
            Next: {next.title} <IconChevronRight size={18} aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            className="wc-btn big ph-next"
            onClick={() => {
              useGameStore.setState({ review: true });
              document.querySelector('.game')?.scrollTo({ top: 0 });
            }}
          >
            Review your month <IconChevronRight size={18} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

export function PhoneMonth({ target, setTarget }: { target: string; setTarget: (id: string) => void }) {
  const review = useGameStore((s) => s.review);
  const listOpen = useGameStore((s) => s.listOpen);
  const focus = useGameStore((s) => s.focus);
  const detail = focus.kind === 'catalog' || focus.kind === 'order' || focus.kind === 'suggestions';
  const band = useBandLevel(!review && !detail);
  return (
    <section className={`phone-month${review || detail ? '' : ' has-chart'}${band ? ` band-${band}` : ''}`} aria-label="Your desk">
      {/* The chart's band under the pinned line (the agreed prototype, 186 px) */}
      {!review && !detail && (
        <div className="ph-chart">
          <StageChart />
        </div>
      )}
      {/* Give-way step 2: the cards fold as the desk's fit 2 (one goal line, no effects line) */}
      <main className="ph-body" data-region="item" data-fit={band >= 2 ? 2 : undefined}>
        {review ? <ReviewPage phone /> : detail ? <Detail target={target} setTarget={setTarget} /> : <Thing />}
      </main>
      <PhoneBottom />
      {listOpen && (
        <div className="ph-sheet">
          <AgendaList form="sheet" />
        </div>
      )}
    </section>
  );
}
