import { useEffect, useRef } from 'react';
import { flushSync } from 'react-dom';
import { useGameStore, usePlayerCountry } from '../store/gameStore';
import { defaultDeskView, meetingPick, setupMonth } from '../lib/month';
import { agendaItems, chooseAllRecommended, chooseAnswer, chooseSmall, currentItem, goBack, goStep, neighbours, sceneToTop, skipItem } from '../lib/agenda';
import { StageChart } from './desk/StageChart';
import { cabinetPick } from '../lib/month';
import { useFitLevel, useLayout } from '../lib/layout';
import { useExecute } from '../lib/useExecute';
import { Thing } from './desk/YourMove';
import { AgendaList } from './desk/AgendaList';
import { Plan } from './desk/Plan';
import { Detail } from './desk/Detail';
import { ReviewPage } from './desk/ReviewPage';
import { PhoneMonth } from './desk/PhoneMonth';
import '../styles/layout.css';
import '../styles/desk-stage.css';
import { BackgroundSheet } from './game/BackgroundSheet';


/**
 * The desk, iteration 5's frame (layout.md 4, the agreed prototype "the Atlas"): the chart is the
 * stage under everything; over it the panel on the left (`[data-map-panel="left"]`, the scene,
 * the review page or an order view) and the Plan's rail on the right (`[data-map-panel="right"]`);
 * the chart's camera frames the free area between them. The state band sits above and the strip
 * below (App). On the short screen (560 px tall or less) the page flows: the chart is a 240 px
 * column on the left, the panel beside it and the Plan below it. Phones get their own tree.
 */

/** Desk keys: 1-4 choose (on the move too), S skip, Enter the recommended answer, J/K next and previous thing, Shift+A
 *  Choose all recommended (only while the list is on screen), / All orders, Ctrl+Enter execute. */
function useDeskKeys(enabled: boolean) {
  const ex = useExecute();
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      const s = useGameStore.getState();
      if (s.activeModal || s.showChronicle || s.drawer || s.showBackstory) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        ex.run();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Enter on a focused button presses that control, not the card shortcut
      if (e.key === 'Enter' && t?.closest('button, a[href], [role="button"]')) return;
      const items = agendaItems(s);
      const cur = currentItem(items, s.agendaKey);
      const detail = s.focus.kind === 'catalog' || s.focus.kind === 'order' || s.focus.kind === 'suggestions';
      const decision = cur?.decision ?? cur?.meeting;
      const options = decision ? decision.options.filter((o) => !cur?.meeting || o.id !== cur.meeting.defaultOptionId) : [];
      if ((e.key === 'b' || e.key === 'B') && !e.shiftKey) {
        // B opens and closes the background, in the same place on every scene (layout.md 3.3)
        const bg = document.querySelector<HTMLElement>('[data-region="item"] [data-background], .ph-body [data-background]');
        if (!bg) return;
        const closing = bg.getAttribute('aria-expanded') === 'true';
        bg.click();
        // Closed, its section goes and the focus with it: back to its button, as Escape does
        if (closing) requestAnimationFrame(() => bg.focus());
      } else if (e.key === 'k') {
        // The strip's own Back: from the review, the last step (it went two steps back)
        goBack();
      } else if (e.key === 'j') {
        // The strip's own Next (the page to its top, the first answer focused); Next from the last step
        // is Check and execute (D-129)
        const { next } = neighbours(items, cur);
        if (next) goStep(next.key);
        else if (cur && !s.review) goStep(undefined);
      } else if (e.key === 'A' && e.shiftKey) {
        // Only where the Recommended list is on screen (RS-005): the rail, a float or an open panel
        const list = document.querySelector('[data-staff-picks] [data-choose-all]');
        if (list && (list as HTMLElement).offsetParent !== null) chooseAllRecommended();
        else return;
      } else if (e.key === '/') {
        e.preventDefault();
        flushSync(() => s.setFocus({ kind: 'catalog' }));
        document.getElementById('catalog-search')?.focus();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && s.focus.kind === 'order') {
        s.removePendingAction(Number(s.focus.id));
        s.setFocus({ kind: 'mission' });
      } else if (detail || s.review || !cur) return;
      // A pick by key moves the focus to Next, as a pick by click does, wherever the focus was (left on
      // the Background button, the next Enter opened Background again)
      else if ((e.key === 's' || e.key === 'S') && cur.kind !== 'own') {
        skipItem(cur);
        focusNext();
      } else if (e.key === 'Enter' && cur.kind === 'crisis' && cur.decision) {
        chooseAnswer(cur, cabinetPick(cur.decision).id);
        focusNext();
      } else if (e.key === 'Enter' && cur.kind === 'meeting' && cur.meeting) {
        const o = meetingPick(cur.meeting);
        if (!o) return;
        chooseAnswer(cur, o.id);
        focusNext();
      } else if (e.key === 'Enter' && cur.kind === 'meetings') {
        chooseSmall(cur);
        focusNext();
      } else if (/^[1-4]$/.test(e.key) && cur.kind === 'move') {
        // The move's cards show their numbers too: the key presses the card that shows it
        const card = Array.from(document.querySelectorAll<HTMLButtonElement>('article.thing[data-thing="move"] [data-region="answers"] .opt:not(.skipopt)'))[Number(e.key) - 1];
        if (!card || card.disabled) return;
        card.click();
        focusNext();
      } else if (/^[1-4]$/.test(e.key) && (cur.kind === 'crisis' || cur.kind === 'meeting')) {
        const o = options[Number(e.key) - 1];
        if (!o) return;
        chooseAnswer(cur, o.id);
        focusNext();
      } else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled, ex]);
}

/** The visible control that moves to the next scene (the panel's Next, the strip's, the phone's). */
function visibleNext(): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>('[data-next], .mb-next, .ph-bottom .ph-next'));
  return all.find((el) => el.offsetParent !== null && !(el as HTMLButtonElement).disabled) ?? null;
}

/** After a pick, the focus to the visible Next, else the Plan's heading (the phone: its Review); never under a dialog. */
function focusNext() {
  const dialog = () => !!document.querySelector('[aria-modal="true"]');
  if (dialog()) return;
  requestAnimationFrame(() => {
    if (dialog()) return;
    const to = visibleNext() ?? document.querySelector<HTMLElement>('#plan-heading, .ph-bottom .ph-review');
    to?.focus();
  });
}

/**
 * After a pick the focus moves to the visible Next (design review 8.3, layout A-6: the scene stays,
 * only Next moves on, so pick then Enter goes one step); where no Next is shown, to the Plan's
 * heading (the phone: its Review button). A pick is an answer, Skip, or a mission move card; only
 * when it came from the scene, so a pointer user's focus elsewhere is not moved.
 */
function useFocusAfterPick() {
  useEffect(
    () =>
      useGameStore.subscribe((s, prev) => {
        if (s.decisionChoices === prev.decisionChoices && s.reviewed === prev.reviewed && s.skipped === prev.skipped && s.pendingActions === prev.pendingActions) return;
        // A scene change is not a pick (a pick may pin the scene on screen: from no key to its key)
        if ((prev.agendaKey !== null && s.agendaKey !== prev.agendaKey) || s.worldState !== prev.worldState) return;
        // A pick sets a card's answer or skips it; a new month clears them all (the scene under the
        // result card holds the focus then, and the result card's Next takes it)
        const set = <T,>(n: Record<string, T> = {}, o: Record<string, T> = {}) => Object.keys(n).some((k) => n[k] !== o[k]);
        const picked = set(s.decisionChoices, prev.decisionChoices) || set(s.reviewed, prev.reviewed) || set(s.skipped, prev.skipped);
        const moved = s.pendingActions.length > 0 && s.pendingActions !== prev.pendingActions;
        if (!picked && !moved) return;
        // Never under a dialog (the result card opens over the next month's scene): focusNext
        const a = document.activeElement as HTMLElement | null;
        // An order added from All orders is not a pick: only the mission move's own cards count
        const fromScene = picked ? a?.closest('[data-region="answers"], .wc-card-hit, .thing .opts') : a?.closest('article.thing[data-thing="move"]');
        if (!fromScene) return;
        focusNext();
      }),
    [],
  );
}

/** The first answer of the scene on the desk (B2's first focus picks the same control). */
const firstAnswer = () => document.querySelector<HTMLElement>('article.thing [data-region="answers"] .opt:not(:disabled)');

/** Puts the focus on the scene's first answer when it fell back to the page. */
function focusHome() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const a = document.activeElement;
      if (a && a !== document.body && a !== document.documentElement) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      firstAnswer()?.focus({ preventScroll: true });
    }),
  );
}

/**
 * The month opens with the focus on the first answer (layout.md 3.3): the scene mounts under the
 * briefing and under the result card, so when Take office or Next month closes them and the focus
 * falls back to the page (the control it came from is gone), it goes there.
 */
function useFocusHome() {
  useEffect(() => {
    const off = useGameStore.subscribe((s, prev) => {
      if (!s.showBackstory && prev.showBackstory) focusHome();
    });
    const isLayer = (n: Node) => n instanceof Element && (n.matches('[aria-modal="true"]') || !!n.querySelector('[aria-modal="true"]'));
    const mo = new MutationObserver((list) => {
      if (list.some((m) => Array.from(m.removedNodes).some(isLayer))) focusHome();
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      off();
      mo.disconnect();
    };
  }, []);
}

/**
 * A new month opens at its top (layout.md 3.3), in every frame a layout scrolls in (sceneToTop): the
 * short screen's page flows and the phone's scene scrolls inside .game, and the scroll a player left
 * at the review kept the next month's first answers above the view, under the band, with the focus
 * on a hidden one (on the phone 700 px down once Background had been opened). The month changes
 * under its result, so the frames go up when the result and the paper close (Next month, the paper's,
 * Escape alike: the flow's flag), after that render; a month that opens with nothing over it (a save
 * loaded) goes up at once. It lives here, mounted in every layout and mode: in the strip it never ran
 * on the phone, which has no strip.
 */
function useNewMonthAtTop(turn: number | undefined) {
  // The month whose first focus is given: a month's result, paper and debrief open over the new month
  // (the desk inert under them, App), so its first answer takes the focus only once they close; a
  // paper read in the middle of a month gives the focus back where it was (useModalFocus)
  const given = useRef(turn);
  useEffect(() => {
    if (turn !== undefined && !useGameStore.getState().showChronicle) {
      given.current = turn;
      sceneToTop();
    }
  }, [turn]);
  useEffect(
    () =>
      useGameStore.subscribe((s, prev) => {
        if (!prev.showChronicle || s.showChronicle) return;
        const t = s.worldState?.turn;
        requestAnimationFrame(() => {
          sceneToTop();
          if (t === undefined || t === given.current) return;
          given.current = t;
          requestAnimationFrame(() => {
            if (document.querySelector('[aria-modal="true"]')) return;
            firstAnswer()?.focus({ preventScroll: true });
          });
        });
      }),
    [],
  );
}

export function Desk() {
  const world = useGameStore((s) => s.worldState);
  const gameOver = useGameStore((s) => s.gameOver);
  const saveId = useGameStore((s) => s.saveId);
  const deskMode = useGameStore((s) => s.deskMode);
  const deskView = useGameStore((s) => s.deskView);
  const review = useGameStore((s) => s.review);
  const listOpen = useGameStore((s) => s.listOpen);
  const focus = useGameStore((s) => s.focus);
  const selected = useGameStore((s) => s.selectedCountryId);
  const picked = useGameStore((s) => s.orderTarget);
  const setTarget = useGameStore((s) => s.setOrderTarget);
  const me = usePlayerCountry();
  const L = useLayout();
  const itemRef = useRef<HTMLElement>(null);
  const agendaKey = useGameStore((s) => s.agendaKey);
  const choices = useGameStore((s) => s.decisionChoices);
  // The Thing never scrolls: when its content is taller than the room, it drops detail in steps
  // The scene sheet takes its content's height: its room is the desk screen (layout.css is-scene)
  const fitted = useFitLevel(itemRef, `${agendaKey}|${review}|${focus.kind}|${Object.keys(choices).length}|${deskMode}`, 3, undefined, false, true);
  // The short screen is in the page flow (nothing to overflow): the scene takes its tightest fit, the
  // picture beside the title, so the answers are in the first view (layout.md 4.3)
  const fit = L.low && !review ? 3 : fitted;
  // A country picked on the big map becomes the order target until the player picks another
  const target = picked || (selected && selected !== world?.playerCountryId ? selected : '');
  const turn = world?.turn;
  // The month's defaults (recommended answers, staff orders) once per save and month
  useEffect(() => {
    if (saveId && turn !== undefined) void setupMonth();
  }, [saveId, turn]);
  // Months 1 and 2, phones and tablets open in "One at a time" (without overwriting the saved choice)
  useEffect(() => {
    if (turn === undefined) return;
    const s = useGameStore.getState();
    if (defaultDeskView(s.worldState, s.deskView) === 'focus' && s.deskView !== 'focus') useGameStore.setState({ deskView: 'focus' });
  }, [turn]);
  useDeskKeys((deskMode === 'desk' || deskMode === 'map') && !gameOver);
  useFocusAfterPick();
  useFocusHome();
  useNewMonthAtTop(turn);
  if (!world || !me || gameOver || deskMode !== 'desk') return null;
  if (L.cls === 'P') return <PhoneMonth target={target} setTarget={setTarget} />;
  const detail = focus.kind === 'catalog' || focus.kind === 'order' || focus.kind === 'suggestions';
  void deskView;
  // An order view under 1280 wide takes the whole width, and the Plan is its bar below (the order
  // cards keep their size: DR-MS-1); elsewhere the Plan is the slip's rail
  const bar = detail && L.cls === 'T';
  return (
    <section className={`desk-screen is-atlas${review ? ' is-review' : ''}${detail ? ' is-wide' : ''}${bar ? ' has-bar' : ''}${L.low ? ' is-low' : ''}`} aria-label="Your desk" data-cls={L.cls}>
      <div className="desk-chart">
        <StageChart />
      </div>
      <main className={`item desk-panel${!detail && !review && !listOpen ? ' is-scene' : ''}`} data-region="item" data-map-panel="left" id="desk-stage" ref={itemRef} data-fit={fit}>
        {review ? <ReviewPage /> : detail ? <Detail target={target} setTarget={setTarget} /> : <Thing />}
        {listOpen && <AgendaList form="panel" />}
      </main>
      <BackgroundSheet />
      {!review && <Plan form={bar ? 'bar' : 'rail'} />}
    </section>
  );
}
