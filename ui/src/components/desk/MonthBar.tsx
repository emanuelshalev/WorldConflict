import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { IconCheck, IconChevronDown, IconChevronLeft, IconChevronRight, IconChevronUp } from '@tabler/icons-react';
import { useGameStore } from '../../store/gameStore';
import { agendaItems, agendaProgress, currentItem, monthSteps, neighbours, openItem, stackLine, stackSentences, stepAt } from '../../lib/agenda';
import { useLayout } from '../../lib/layout';
import { TERMS } from '../../lib/glossary';
import { budgetStatus } from '../../lib/budget';
import '../../styles/v5.css';
import '../game/strip.css';

/**
 * The month's strip (the map-first look, design review 4.6; layout.md 3.2): where you are as a
 * sentence, the month's steps by name with their numbers ("1 Tanker seized · 2 Your move · 3 Iran
 * calls"), the current one marked and done ones with a check and "done", the folded stack with its
 * count and cost ("Your ministers take 4 more · Free", the `.see-all` that opens the whole list),
 * its sentence when a minister's free answer hurts a goal, Back (k), Next (j) with the next
 * thing's title, and Check and execute. The frame (B3) places it in the bottom strip.
 */
/**
 * True when the strip took a second row, or (the short screen's one row, which does not wrap) its
 * content runs past its width: four steps or a long title would push Next off the screen. The width
 * is read only once the fonts are in (a fallback font is wider, and the ladder only goes down).
 */
function stripWraps(el: HTMLElement): boolean {
  if (document.fonts.status === 'loaded' && el.scrollWidth > el.clientWidth + 1) return true;
  const kids = [...el.children].filter((k): k is HTMLElement => k instanceof HTMLElement && k.offsetParent !== null && !k.hasAttribute('data-own-row'));
  if (kids.length < 2) return false;
  const lowestTop = Math.max(...kids.map((k) => k.offsetTop));
  const firstBottom = Math.min(...kids.map((k) => k.offsetTop + k.offsetHeight));
  return lowestTop >= firstBottom - 1;
}

/**
 * The strip stays one row (the prototype's 3rem route): when the full words would take a second row
 * it goes tight (1: the steps' short names, "4 more · Free", Next without the title; 2: the where
 * line keeps only its progress, the steps mark where you are), and back when the window grows 80 px
 * past the width it went tight at. A new layout (key: the class, short or not) starts loose again, so
 * a resize's passing frame, the old words in the new width, leaves nothing behind.
 */
function useTightStrip(key: string) {
  const ref = useRef<HTMLElement>(null);
  const [state, setState] = useState<{ key: string; at: number[] }>({ key, at: [] });
  const at = state.key === key ? state.at : [];
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const setAt = (next: number[]) => setState({ key, at: next });
    const check = () => {
      const w = window.innerWidth;
      if (at.length && w > at[at.length - 1] + 80) setAt(at.slice(0, -1));
      else if (at.length < 2 && stripWraps(el)) setAt([...at, w]);
    };
    let live = true;
    void document.fonts.ready.then(() => live && check());
    // The strip's height reaches the page as --strip-h (the short screen's first view, layout.css)
    const strip = () => document.documentElement.style.setProperty('--strip-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    check();
    strip();
    const ro = new ResizeObserver(() => {
      check();
      strip();
    });
    ro.observe(el);
    return () => {
      live = false;
      ro.disconnect();
    };
  });
  return { ref, tight: at.length };
}

/**
 * A new month opens at its top (layout.md 3.3). The short screen's page flows (the others' window does
 * not scroll, so this is no change there), and the scroll a player
 * left at the review kept the next month's first answers above the view, under the band, with the
 * focus on a hidden one. The month changes under the result card, so the page goes up once no layer
 * is left over it (Next month, the paper's, Escape alike), before the focus moves to the first answer.
 */
function useNewMonthAtTop(turn: number | undefined) {
  useEffect(() => {
    if (turn === undefined) return;
    let pending = true;
    const up = () => {
      if (!pending || document.querySelector('[aria-modal="true"]')) return;
      pending = false;
      mo.disconnect();
      window.scrollTo(0, 0);
    };
    const mo = new MutationObserver(up);
    mo.observe(document.body, { childList: true, subtree: true });
    up();
    return () => mo.disconnect();
  }, [turn]);
}

export function MonthBar() {
  const L = useLayout();
  const { ref, tight } = useTightStrip(`${L.cls}|${L.low}|${L.short}`);
  const world = useGameStore((s) => s.worldState);
  const gameOver = useGameStore((s) => s.gameOver);
  const review = useGameStore((s) => s.review);
  const focus = useGameStore((s) => s.focus);
  const deskMode = useGameStore((s) => s.deskMode);
  const listOpen = useGameStore((s) => s.listOpen);
  const agendaKey = useGameStore((s) => s.agendaKey);
  // Re-derive the agenda when the month's choices change
  useGameStore((s) => s.decisionChoices);
  useGameStore((s) => s.reviewed);
  useGameStore((s) => s.pendingActions);
  useGameStore((s) => s.skipped);
  useGameStore((s) => s.missionImpact);
  useNewMonthAtTop(world?.turn);
  const budget = budgetStatus();
  if (!world || gameOver) return null;
  const pcLeft = budget ? budget.pc.left : world.politicalCapital;
  // The phone has no strip: its pinned top holds the step button, its bottom bar Back and Next
  if (L.cls === 'P') return null;
  const state = useGameStore.getState();
  const items = agendaItems(state);
  const cur = currentItem(items, agendaKey);
  const { done, total, left } = agendaProgress(items);
  const { back, next } = neighbours(items, cur, state);
  const { steps, rest } = monthSteps(items, state);
  // One counter (D-129): the step's place in the engine's sequence, "1 of 3"; a thing of the stack has none
  const { at, of } = stepAt(items, cur, state);
  const count = at ? `${at} of ${of}` : '';
  const detail = deskMode === 'desk' && (focus.kind === 'catalog' || focus.kind === 'order' || focus.kind === 'suggestions');
  const first = world.turn === 0;
  const goReview = () => useGameStore.setState({ review: true, deskMode: 'desk', listOpen: false, focus: { kind: 'mission' } });
  const title = review ? 'Check what will happen' : detail ? (focus.kind === 'catalog' ? 'All orders' : focus.kind === 'order' ? 'An order of this month' : 'Orders to consider') : cur ? `${count ? `${count}${L.cls === 'T' || L.low ? ' ·' : ':'} ` : ''}${cur.title}${cur.call ? ` · ${TERMS.yourCall.name}` : ''}` : 'A quiet month';
  // One line plus its count (the layout ruling 2.4): the sentence only from 1280 wide
  const sub =
    first && L.short && !review
      ? `${done} of ${total} done${L.cls !== 'T' && !L.low ? '. Choose or skip each, then check and execute.' : ''}`
      : total
        ? `${done} done, ${left} to go`
        : 'Nothing to decide this month';
  const narrow = L.short || !L.planRail || tight > 0;
  // The short screen and 701 to 1279: Back and Next by their arrows and key caps, so the strip's
  // title keeps one line (the layout ruling 2.4); their words stay their names
  const arrows = L.low || L.cls === 'T';
  const stack = stackLine(rest);
  const said = stackSentences(rest, state);
  return (
    <nav ref={ref} className={`month-bar v5 v5-strip${narrow ? ' is-tight' : ''}${tight > 1 && steps.length > 0 ? ' is-tighter' : ''}`} data-region="bar" data-strip="" aria-label="This month">
      <p className="mb-where">
        {/* The short screen keeps "1 of 3" on its one line: the steps beside it name each card, and
            the rest of the title stays for screen readers (layout.css hides the spans here) */}
        <b>{L.low && cur && count && !review && !detail ? <>{count}<span>{title.slice(count.length)}</span></> : title}</b>
        <span>{sub}</span>
      </p>
      {steps.length > 0 && (
        <ol className="mb-steps" aria-label="The month's steps">
          {steps.map((s) => {
            const here = !review && s.item.key === cur?.key;
            const ok = s.item.state === 'decided' || s.item.state === 'skipped';
            return (
              <li key={s.item.key}>
                <button type="button" className={`mb-step${here ? ' now' : ''}${ok ? ' is-done' : ''}`} aria-current={here ? 'step' : undefined} onClick={() => openItem(s.item.key)} data-step-key={s.item.key}>
                  <span className="v5-sn" aria-hidden>
                    {s.n}
                  </span>
                  <span className="mb-step-t">
                    {narrow ? s.short : s.name}
                    {s.name !== s.item.title && <span className="sr-only">: {s.item.title}</span>}
                  </span>
                  {ok && (
                    <span className="mb-step-ok">
                      <IconCheck size={14} aria-hidden /> <span className="mb-step-ok-t">done</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          <li>
            {/* The short screen: the Plan is below the scene, so this step stands in for it with its
                count, the capital left (the layout ruling 2.7) */}
            <button type="button" className={`mb-step mb-exec${review ? ' now' : ''}`} onClick={goReview} data-step="execute" aria-current={review ? 'step' : undefined} aria-label={review ? 'Execute: checking what will happen' : `Check and execute${L.low ? `, ◆ ${pcLeft} left` : ''}`}>
              <span className="mb-step-t">Execute{L.low ? ` · ◆ ${pcLeft} left` : ''}</span>
            </button>
          </li>
        </ol>
      )}
      <button type="button" className="wc-btn mb-btn see-all" aria-expanded={listOpen} aria-controls="agenda-list" onClick={() => useGameStore.setState({ listOpen: !listOpen })} data-stack={rest.length}>
        {stack ? (
          <>
            <span className="v5-sn is-more" aria-hidden>
              +{rest.length}
            </span>{' '}
            <span className="mb-see-t">{narrow ? `${rest.length} more · Free` : stack}</span>
          </>
        ) : (
          `See all ${items.length}`
        )}{' '}
        {listOpen ? <IconChevronUp size={16} aria-hidden /> : <IconChevronDown size={16} aria-hidden />}
      </button>
      {said.length > 0 && (
        <p className="mb-stack-say" data-stack-say="" data-own-row="">
          {said[0]}
          {said.length > 1 ? ` And ${said.length - 1} more in the list.` : ''}
        </p>
      )}
      <button type="button" className="wc-btn mb-btn mb-back" disabled={!back && !review && !detail} onClick={() => (review || detail ? openItem(cur?.key ?? '') : back && openItem(back.key))} aria-label={arrows ? 'Back' : undefined}>
        <IconChevronLeft size={16} aria-hidden /> {!arrows && 'Back '}<kbd className="v5-key">k</kbd>
      </button>
      {/* Next walks the steps; from the last step (or a thing of the stack) it is Check and execute (D-129) */}
      {!review && !detail && steps.length > 0 && (
        <button type="button" className="wc-btn mb-btn mb-next" onClick={() => (next ? openItem(next.key) : goReview())} aria-label={`Next: ${next ? next.title : 'Check and execute'}`} data-next-to={next ? next.key : 'review'}>
          {arrows ? null : L.planRail && !narrow ? (
            <>
              Next: <span className="mb-next-t">{next ? next.title : 'Check and execute'}</span>
            </>
          ) : (
            'Next'
          )}{' '}
          <IconChevronRight size={16} aria-hidden /> <kbd className="v5-key">j</kbd>
        </button>
      )}
      {!review && steps.length === 0 && (
        <button type="button" className="wc-btn mb-btn mb-check" onClick={goReview}>
          Check and execute <IconChevronRight size={16} aria-hidden />
        </button>
      )}
    </nav>
  );
}
