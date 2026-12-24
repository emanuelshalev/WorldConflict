import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconArrowDown, IconChevronLeft, IconChevronRight, IconListDetails } from '@tabler/icons-react';
import { useGameStore } from '../../store/gameStore';
import { agendaItems, agendaProgress, currentItem, neighbours, openItem } from '../../lib/agenda';
import { Thing } from './YourMove';
import { ReviewPage } from './ReviewPage';
import { AgendaList } from './AgendaList';
import { Detail } from './Detail';
import { ExecuteButton, Recommended } from './Plan';
import { executeNow } from '../../lib/agenda';
import { ModeSwitch } from '../StateBand';
import { useStaffPicks } from '../../lib/useStaffPicks';
import { TERMS } from '../../lib/glossary';
import { StageChart } from './StageChart';
import { CoachBubble } from './Coach';

/**
 * Phones (design-layout L-15, design-agenda 0.1): their own tree, one thing per screen. The sticky
 * top holds the state line (StateBand) and the thing line (Back, "2 of 6 · Xi Jinping calls / 1
 * done, 5 to go", See all); the thing scrolls with the page; the sticky bottom holds the cue for
 * answers below the fold (with its count, it scrolls to the first) and one button: Next, or on the
 * review screen and in Map mode Execute with its consequence line. No inner scroll regions.
 */

/** The thing line under the state line (MonthBar's phone form). */
export function PhoneThingLine() {
  const agendaKey = useGameStore((s) => s.agendaKey);
  const review = useGameStore((s) => s.review);
  const listOpen = useGameStore((s) => s.listOpen);
  useGameStore((s) => s.decisionChoices);
  useGameStore((s) => s.reviewed);
  useGameStore((s) => s.skipped);
  useGameStore((s) => s.pendingActions);
  const items = agendaItems();
  const cur = currentItem(items, agendaKey);
  const { back } = neighbours(items, cur);
  const { done, total } = agendaProgress(items);
  const at = cur ? items.findIndex((x) => x.key === cur.key) + 1 : 0;
  return (
    <nav className="ph-thingline month-bar" data-region="bar" aria-label="This month">
      {/* Back is its arrow on the phone (the word stays its name): the title gets the width (C4) */}
      <button type="button" className="wc-btn small ph-back" disabled={!back && !review} onClick={() => (review ? useGameStore.setState({ review: false }) : back && openItem(back.key))} aria-label="Back" title="Back">
        <IconChevronLeft size={18} aria-hidden /> <span className="ph-back-word">Back</span>
      </button>
      <p className="mb-where">
        <b>{review ? 'Review your month' : cur ? `${at} of ${items.length} · ${cur.title}${cur.call ? ' · Your call' : ''}` : 'A quiet month'}</b>
        <span>
          {done} of {total} done
        </span>
      </p>
      <button type="button" className="wc-btn small see-all" aria-expanded={listOpen} onClick={() => useGameStore.setState({ listOpen: !listOpen })}>
        <IconListDetails size={16} aria-hidden /> See all {items.length}
      </button>
      {/* design-layout section 5: on phones the Desk / Map switch lives in the thing line, under
          See all in the right column (C4: the line is one block, not a row for the switch) */}
      <ModeSwitch />
    </nav>
  );
}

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
      const badge = document.querySelector<HTMLElement>('.ph-body .thing .sel-badge');
      const badgeBelow = !!badge && badge.getBoundingClientRect().top > limit - 1;
      set({ n: hidden.length, skip: hidden.some((c) => c.classList.contains('skipopt')), first: hidden[0] ?? null, badgeBelow });
    };
    measure();
    const t = window.setTimeout(measure, 400);
    scroller?.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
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
  const { next } = neighbours(items, cur);
  const below = useBelow(`${agendaKey}|${review}|${map}`);
  const { n } = useStaffPicks();
  const [recOpen, setRecOpen] = useState(false);
  const answers = below.n - (below.skip ? 1 : 0);
  const cue = below.n > 0 && !review ? `${answers > 0 ? `${answers} more answer${answers === 1 ? '' : 's'}${below.skip ? ' and Skip' : ''}` : 'Skip'} below` : '';
  const go = (key: string) => {
    openItem(key);
    document.querySelector('.game')?.scrollTo({ top: 0 });
  };
  return (
    <div className="ph-bottom" ref={barRef} data-region="plan" data-form="sheet">
      {/* Month 1 on a phone: the open call's leave sentence is below the first screen, so the bar
          carries it until the badge itself is in view (D-85 item 5, the same words: leaveText) */}
      {!review && !map && below.badgeBelow && cur?.leave && (
        <p className="ph-leave" data-leave="">
          No answer yet. {cur.leave}.
        </p>
      )}
      {cue && (
        <button type="button" className="wc-btn small ph-below" onClick={() => below.first?.scrollIntoView({ block: 'center', behavior: 'smooth' })} data-below-cue="">
          {cue} <IconArrowDown size={15} aria-hidden />
        </button>
      )}
      {map && recOpen && (
        <div className="ph-sheet ph-rec" role="dialog" aria-label={TERMS.recommended.name}>
          <button type="button" className="wc-btn small al-close" onClick={() => setRecOpen(false)}>
            Close
          </button>
          <Recommended compact onOpen={() => setRecOpen(false)} />
        </div>
      )}
      {map && (
        <button type="button" className="wc-btn small pbar-review" aria-expanded={recOpen} onClick={() => setRecOpen((v) => !v)}>
          <IconListDetails size={15} aria-hidden /> {TERMS.reviewRecommended.name.replace('{n}', String(n))}
        </button>
      )}
      {review || map ? (
        <>
          {/* Step 3 on the phone: Execute is the next action only here (the review screen), so the
              tip stands in the bar above it; never over the order list (CA, DR-OC-5; RS-008-2) */}
          {review && !map && <CoachBubble step="execute" place="inline" />}
          <p className="ph-conseq">
            <b>If you execute now:</b> {executeNow()[0]}
          </p>
          <ExecuteButton />
        </>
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
  );
}

/**
 * When the answers do not fit above the bottom bar, the picture band gives way first (layout.md 4.2:
 * step 1, 186 px to 112 px; step 3, the band goes and the scene's own picture heads it). A level
 * holds for its scene until the next one, so the band never flickers between heights.
 */
function useBandLevel(on: boolean): number {
  const agendaKey = useGameStore((s) => s.agendaKey);
  const [st, setSt] = useState<{ key: string | null; level: number }>({ key: null, level: 0 });
  const level = on && st.key === agendaKey ? st.level : 0;
  // Measured after layout, once the scene and the bar are in place
  useLayoutEffect(() => {
    if (!on || level >= 2) return;
    const t = window.setTimeout(() => {
      const ans = document.querySelector('.ph-body [data-region="answers"]');
      const bar = document.querySelector('.ph-bottom');
      if (ans && bar && ans.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1) setSt({ key: agendaKey, level: level + 1 });
    }, 120);
    return () => window.clearTimeout(t);
  });
  return level;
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
      <main className="ph-body" data-region="item">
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
