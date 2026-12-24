import { useEffect, useLayoutEffect, useRef } from 'react';
import { setBackground, useBackground } from './sceneState';

/**
 * Background over the chart's free area on the desk's middle sizes (layout.md 4.4, the integrated
 * design review): from 701 wide and 561 tall up to 1599 wide the scene's Background, which the
 * scene builds at its panel's foot, opens as a sheet over the chart, on the side away from the panel,
 * as a non-modal popover in the top layer (the panel clips and contains what it holds, so no CSS
 * place inside it reaches the chart). The section stays where React keeps it; this only lifts it:
 * the popover, its place (between the panel and the Plan rail, the panel's height), a Close button,
 * and the reading region's mark (layout section 7: a longer Background scrolls, signalled by the fade
 * at its foot). The focus moves to it when the player opens it; Escape or Close shuts it and gives
 * the focus back to the Background button. Under a dialog (the result card, a drawer) it is not drawn
 * (scene.css). Elsewhere (the phone, the short screen, 1600 and up, Map mode) it stays where the
 * scene puts it. On the short screen (701 wide and up, 560 tall or less) that place is below the
 * first view, so opening it there scrolls the page to it, its head under the pinned band, and moves
 * the focus to it (a press that changed nothing in view looked like it did nothing; "How much?" is
 * a section of it at that size); Escape shuts it and gives the focus back to the button.
 */
const SIZES = '(min-width: 701px) and (max-width: 1599px) and (min-height: 561px)';
const SHORT = '(min-width: 701px) and (max-height: 560px)';
const GAP = 16;
const WIDTH = 416;

// Desk mode's panel, or Map mode's card (MapMonth mounts this too: on the short screen its card is
// in the page flow, Background at its foot below the first view; it is never lifted into the sheet)
const section = () => document.querySelector<HTMLElement>('.desk-screen .desk-panel .sc-bg, .map-month:not(.is-phone) .mapcard .sc-bg');
const toButton = () => document.querySelector<HTMLElement>('.desk-screen .desk-panel [data-background], .map-month:not(.is-phone) .mapcard [data-background]')?.focus();

function close() {
  setBackground(false);
  requestAnimationFrame(toButton);
}

function place(el: HTMLElement) {
  const panel = el.closest('.desk-panel')?.getBoundingClientRect();
  if (!panel) return;
  const rail = document.querySelector('.desk-screen > aside.plan')?.getBoundingClientRect();
  const left = panel.right + GAP;
  const right = (rail && rail.width > 0 && rail.left > panel.right ? rail.left : window.innerWidth) - GAP;
  const width = Math.max(0, Math.min(WIDTH, right - left));
  el.style.setProperty('--bgs-left', `${Math.round(right - width)}px`);
  el.style.setProperty('--bgs-top', `${Math.round(panel.top)}px`);
  el.style.setProperty('--bgs-w', `${Math.round(width)}px`);
  el.style.setProperty('--bgs-h', `${Math.round(panel.height)}px`);
}

/** The short screen: bring the section, opened at the panel's foot, into view and give it the focus. */
function reveal(el: HTMLElement) {
  // A sheet let down (a resize) takes its tabindex with it: set it each time
  el.tabIndex = -1;
  if (!el.hasAttribute('data-reveal')) {
    el.setAttribute('data-reveal', '');
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || el.hasAttribute('data-sheet')) return;
      e.preventDefault();
      e.stopPropagation();
      close();
    });
  }
  const top = document.querySelector('[data-region="state"]')?.getBoundingClientRect().bottom ?? 0;
  window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - top - 8));
  el.focus({ preventScroll: true });
}

/** Lift the open section into its sheet (once per section), or let it down where the size does not take one. */
function apply(focus: boolean) {
  const el = section();
  if (!el || typeof el.showPopover !== 'function') return;
  const want = window.matchMedia(SIZES).matches && !el.closest('.mapcard');
  const lifted = el.hasAttribute('data-sheet');
  if (!want) {
    if (lifted) {
      const had = el.contains(document.activeElement);
      if (el.matches(':popover-open')) el.hidePopover();
      el.removeAttribute('popover');
      el.removeAttribute('data-sheet');
      el.removeAttribute('data-scroll');
      el.removeAttribute('tabindex');
      el.querySelector('[data-bg-close]')?.remove();
      // Back at the panel's foot it can be out of view: the focus goes back to its button
      if (had) toButton();
    }
    if (focus && window.matchMedia(SHORT).matches) reveal(el);
    return;
  }
  place(el);
  if (lifted) return;
  el.setAttribute('popover', 'manual');
  el.setAttribute('data-sheet', '');
  el.setAttribute('data-scroll', 'reading');
  el.tabIndex = -1;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'wc-btn small sc-bg-close';
  btn.textContent = 'Close';
  btn.setAttribute('data-bg-close', '');
  btn.addEventListener('click', close);
  el.prepend(btn);
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    close();
  });
  el.showPopover();
  if (focus) el.focus({ preventScroll: true });
}

export function BackgroundSheet() {
  const [open] = useBackground();
  const was = useRef(open);
  // Before the panel's fit measures it (a child's layout effect runs before its parent's): lifted,
  // the section takes no room at the panel's foot. Every commit, since a new scene builds a new one
  useLayoutEffect(() => {
    if (open) apply(!was.current);
    was.current = open;
  });
  // The scene can rebuild its section without this rendering (and the window can change size)
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return;
    const root = document.querySelector('.desk-screen .desk-panel, .map-month:not(.is-phone) .mapcard');
    const mo = root ? new MutationObserver(() => apply(false)) : null;
    if (root) mo?.observe(root, { childList: true, subtree: true });
    const onResize = () => apply(false);
    window.addEventListener('resize', onResize);
    return () => {
      mo?.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);
  return null;
}
