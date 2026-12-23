# Layout and visual baselines

Last changed 2026-12-23. Kept by the UX designer, with the art director for the look. The method is in `devloop/method/layout-audit.md`; this page is the rules.

## The reference screen

- **1920 by 1080 is the reference**: specs, mocks, the engineer's own check and the integrated design review are made there first.
- **A screen larger than the reference is scaled by its short side** (1440 tall is the 1080 layout times 1.333, D-87). A screen of the reference's shape (2560 by 1440, 3840 by 2160) then shows the reference layout exactly, larger, checked by an automated comparison. A screen of another shape (the owner's 3440 by 1440 ultrawide, checked by name) is not the reference layout scaled up: it keeps the same regions in the same places and spends the width left after scaling on more columns inside them, overlays included, never on empty sides, a centred strip or longer lines.
- Other shapes (390 phone, 720 by 450 short screen, 1024, 1366, 1440) are the screen-size pass. Customers always play on their own device; the reference screen is never a reason to move one.

## Use the screen, hide nothing

- At laptop size or larger, nothing the player must see or act on sits in an inner scroll or below the fold.
- State has its own area that is always visible; the main action is always on screen.
- A wide screen uses its width: at least 0.85 of it at 1920 and wider, on the game screen and on every overlay (the result, the debrief, the paper).
- A small screen collapses visibly: a summary with a count stands in for what is folded, never nothing.
- No control is cut off or covered by another element.
- **The current decision's answers are in the first view at every size**, never below the fold or under a pinned bar.
- **A short screen (560 px tall or less) pins one line only**, the state, at most 12% of its height; everything else is in the page's flow, which may scroll. This is the short screen's own rule, not an exemption from the laptop rules.

## Keyboard and focus

- When a decision arrives, the focus is on its first answer, and the answers are labelled by the question.
- The Tab order follows the visual order; every control shows a focus ring of at least 2 px at 3:1 against the surface; no focused control is covered by a pinned bar (the page's scroll padding equals the bars).
- Escape closes any sheet or panel and returns the focus to what opened it. Every shortcut is shown on the control it presses where a keyboard is in use (a fine pointer, or after a key press), never on a touch screen.

## The layout audit

- **A change to a screen's layout runs the audit before the design review**: `node devloop/kit/layout-audit.mjs <url> --config devloop/instances/world-conflict/layout-audit.config.mjs`. It measures every viewport from the first view (scrolled to the top) and exits 1 on a broken rule; its report and screenshots are the review's evidence.
- **Fix the layout, not the configuration.** Adding a scroller to `exempt` or a panel to `ignore` needs a reason a player would accept, written beside the entry.
- A report about space, scrolling or hidden content becomes a guard on the audit.
- The audit's sizes include the short screen (720 by 450) with its own rules, and the keyboard rules are measured by Tab from the first focus.

## Visual baselines

- `tests/visual/surfaces.visual.ts` compares the game's screens with committed pictures in the full verify gate (a pixel may differ by 0.2, and 1.5% of a picture's pixels may differ).
- Baselines are per system: Linux in `tests/visual/__screenshots__/surfaces.visual.ts/`, Windows in its `win32/` folder. `npm run verify -- --update-visual` rewrites only the set of the system it runs on.
- **Regenerate only after an intended change**, in the same commit as the change, and **look at every regenerated picture** (its size and its content) before committing: a fully masked capture has been committed as a baseline before.
- Never regenerate with font smoothing off (a Remote Desktop session turns it off), nor while another full gate runs.
- A new screen or a new state of one gets a baseline with the package that adds it.
- The baselines cannot judge taste, motion or whether a screen is dull, cramped or empty: a person looks at the screenshots.

## The design review

- Anything a player will see starts from a spec and mocks at the reference screen, naming the keep list rows it touches as preserved, changed on purpose or moved.
- A package that changes the interface merges on the gate plus the engineer's own screenshot check at the reference screen.
- **One integrated design review at the end of Build** (the UX designer, the art director, the game designer for what each screen asks of the player, the software architect for the code against its design) on the real built screens, recorded in Genesis (`gate world-conflict design-review pass|fail`). Its findings hold the customers' round like QA's.
- One component per concept, shared by the desk and the map; tokens from `ui/src/styles/wc.css`; the scene system in `ui/src/scenes/` is the house style.
- Contrast AA, reduced motion respected, palettes safe for colour-blind players.

## Change log

- 2026-12-23: the short screen's rule (720 by 450, one pinned line), the answers in the first view at every size, the keyboard and focus rules, the used width on every overlay, and the scaling rule read for screens of another shape (iteration 5, from the UX designer's layout design, applied by the software architect); shortcuts are shown where a keyboard is in use and never on a touch screen (the concept test, a tablet customer).
- 2026-12-21: first version, from the layout audit method, the UX designer's and art director's charters, and the owner's review rule and reference screen decisions of 2026-11-24.
