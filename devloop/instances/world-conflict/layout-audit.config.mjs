// World Conflict layout audit config (kit: devloop/kit/layout-audit.mjs, method:
// devloop/method/layout-audit.md, finding RS-008, decisions D-80, D-81). Regions are the five of
// design-layout.md L-1 on their real selectors (section 10): State, the month Bar, the List, the
// Thing and the Plan; `summary` is the visible, counted stand-in a small screen shows instead
// ("See all 7", the phone's thing line). The CEO plays at 3440x1440, 100% zoom (RS-008): listed and
// reported first, labelled "CEO". Iteration 5 (runs/iter-05/design/layout.md section 8.2, design
// review 8.3 B3): the short screen 720x450 (Victor, keyboard and zoom) with its own rules, the
// current decision's answers as a region in the first view at every size, and the keyboard measured
// by Tab from the first focus. No entry was added to `exempt` or `ignore` for any of it.
export const VIEWPORTS = [
  { width: 3440, height: 1440, label: 'CEO' },
  { width: 390, height: 844 },
  { width: 720, height: 450, label: 'short' },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
  { width: 3840, height: 2160 },
];

/** The short screen: 560 px tall or less and 701 wide or more (lib/layout.ts `low`). */
const SHORT = { minWidth: 701, maxHeight: 560 };

/** The game screen: Desk mode and Map mode. */
export const game = {
  regions: [
    // L-5: the state band, dedicated and always visible
    { id: 'state', selector: '[data-region="state"]' },
    { id: 'bar', selector: '[data-region="bar"]' },
    // The current thing (desk, map card, phone page)
    { id: 'item', selector: '[data-region="item"]' },
    // The current decision's answers (or the mission move's order cards), the default included
    { id: 'answers', selector: '[data-region="answers"]' },
    // The Plan in its form (rail, float, bar; the phone's bottom bar); on the short screen it sits
    // below the scene in the page flow and the strip's Execute step with its count stands in for it
    { id: 'plan', selector: '[data-region="plan"]', summary: '[data-step="execute"]' },
    // The month's things: the step strip, its stack behind "Your ministers take n more"
    { id: 'list', selector: '[data-region="list"]', summary: '.month-bar .see-all, .state-band .see-all' },
    // Execute (phones: only on the review screen, in Desk and Map mode, so it is not listed there)
    { id: 'execute', selector: '.execute-btn' },
  ],
  // Every region box counts as content; in Map mode the map fills the area (design-layout AC-L3)
  content: ['[data-region]', '.mode-map .map-stage .map-container'],
  // The news ticker is a marquee (its track overflows by design); the map canvas is not a control;
  // the phone's below-the-fold cue sits in the sticky bottom bar on purpose
  ignore: ['.ticker', '.maplibregl-canvas-container', '.maplibregl-control-container', '.ph-bottom .below'],
  // Section 7: the only regions allowed to scroll, each signalled
  exempt: ['[data-scroll="reading"]'],
  rules: [
    { id: 'no-inner-scroll', check: 'inner-scroll', when: { minWidth: 1024, minHeight: 768 } },
    { id: 'no-page-scroll', check: 'page-scroll', when: { minWidth: 1024, minHeight: 768 } },
    { id: 'no-hidden-items', check: 'below-fold', when: { minWidth: 1024, minHeight: 768 } },
    { id: 'use-the-width', check: 'used-width', when: { minWidth: 1920 }, min: 0.85 },
    { id: 'collapsed-not-hidden', check: 'collapsed-not-hidden', when: { widths: [390, 1024] }, regions: ['list'] },
    { id: 'state-visible', check: 'collapsed-not-hidden', regions: ['state', 'bar', 'item', 'plan', 'execute'], when: { minWidth: 1024 } },
    { id: 'not-covered', check: 'occluded', when: { minWidth: 701 } },
    // Every size: the current decision's answers in the first view and under nothing (the phone's
    // sticky bars included)
    { id: 'answers-in-first-view', check: 'below-fold', regions: ['answers'] },
    { id: 'answers-not-covered', check: 'occluded', regions: ['answers'] },
    // The short screen: one pinned line (the state, at most 12% of the height); the state, the
    // scene and its answers on screen, the strip on screen or in its counted step, and the Plan:
    // it sits below the scene in the page flow and the strip's Execute step stands in for it with
    // its count, "Execute · ◆ n left" (layout.md 8.2, the layout ruling 2.7)
    { id: 'low-one-pinned-line', check: 'pinned-height', max: 0.12, when: SHORT },
    { id: 'low-state-and-scene', check: 'collapsed-not-hidden', regions: ['state', 'item', 'answers', 'plan', 'list'], when: SHORT },
    // The phone: the pinned top (two lines) and the bottom bar (one row) take at most 0.2 of the
    // height (the layout ruling 1 and 2.2)
    { id: 'phone-pinned', check: 'pinned-height', max: 0.2, when: { maxWidth: 700 } },
    // The keyboard, every size: the focus starts on the first answer, and Tab from there never
    // lands under a bar, out of view or without a ring
    { id: 'focus-starts-on-answers', check: 'first-focus', regions: ['answers'] },
    { id: 'focus-never-covered', check: 'focus-path', steps: 12 },
  ],
};

/** The result card after Execute (a dialog over the desk). */
export const result = {
  root: '.result-overlay',
  regions: [
    { id: 'result', selector: '.result-card .rc-sentence' },
    { id: 'next', selector: '.result-card .rc-next' },
  ],
  content: ['.result-card'],
  ignore: ['.ticker'],
  exempt: [],
  rules: [
    { id: 'no-inner-scroll', check: 'inner-scroll', when: { minWidth: 1024, minHeight: 768 } },
    { id: 'no-hidden-items', check: 'below-fold', when: { minWidth: 1024, minHeight: 768 } },
    { id: 'collapsed-not-hidden', check: 'collapsed-not-hidden', when: { widths: [390, 1024] } },
    { id: 'result-visible', check: 'collapsed-not-hidden', when: { minWidth: 1024 } },
    // The sentence and Next month at every size, the short screen and the phone included
    { id: 'result-visible-everywhere', check: 'collapsed-not-hidden' },
    { id: 'use-the-width', check: 'used-width', when: { minWidth: 1920 }, min: 0.85 },
    // The short screen: the state line and the card's own foot as one row with Next month, which
    // stays in view while the card scrolls in its layer (the card is taller than 450 px): 47 and at
    // most 56 px are 0.23 of 450 (the layout ruling 2.7)
    { id: 'low-pinned-lines', check: 'pinned-height', max: 0.25, when: SHORT },
    // Next month holds the focus when the card arrives (Victor praised it), and Tab stays visible
    { id: 'focus-starts-on-next', check: 'first-focus', regions: ['next'] },
    { id: 'focus-never-covered', check: 'focus-path', steps: 12 },
  ],
};

/** The month's debrief (See everything): uses the width from 1920 (layout.md 4.5). */
export const debrief = {
  root: '.debrief',
  regions: [],
  content: ['.debrief'],
  ignore: ['.ticker'],
  exempt: [],
  rules: [{ id: 'use-the-width', check: 'used-width', when: { minWidth: 1920 }, min: 0.85 }],
};

/** The paper: uses the width from 1920, in columns at 3440 (layout.md 4.5). */
export const paper = {
  root: '.paper-overlay',
  regions: [{ id: 'continue', selector: '.paper-next' }],
  content: ['.paper'],
  ignore: ['.ticker'],
  exempt: [],
  rules: [
    { id: 'use-the-width', check: 'used-width', when: { minWidth: 1920 }, min: 0.85 },
    { id: 'continue-visible', check: 'collapsed-not-hidden' },
  ],
};

export default { viewports: VIEWPORTS, game, result, debrief, paper };
