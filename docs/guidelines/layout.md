# Layout and visual baselines

Last changed 2026-12-21. Kept by the UX designer, with the art director for the look. The method is in `devloop/method/layout-audit.md`; this page is the rules.

## The reference screen

- **1920 by 1080 is the reference**: specs, mocks, the engineer's own check and the integrated design review are made there first.
- **Larger screens show the reference layout scaled up** (2560 by 1440, 3840 by 2160), checked by an automated comparison; the owner's ultrawide (3440 by 1440) is checked by name.
- Other shapes (390 phone, 1024, 1366, 1440) are the screen-size pass. Customers always play on their own device; the reference screen is never a reason to move one.

## Use the screen, hide nothing

- At laptop size or larger, nothing the player must see or act on sits in an inner scroll or below the fold.
- State has its own area that is always visible; the main action is always on screen.
- A wide screen uses its width (at least 0.85 of it at 1920 and wider).
- A small screen collapses visibly: a summary with a count stands in for what is folded, never nothing.
- No control is cut off or covered by another element.

## The layout audit

- **A change to a screen's layout runs the audit before the design review**: `node devloop/kit/layout-audit.mjs <url> --config devloop/instances/world-conflict/layout-audit.config.mjs`. It measures every viewport from the first view (scrolled to the top) and exits 1 on a broken rule; its report and screenshots are the review's evidence.
- **Fix the layout, not the configuration.** Adding a scroller to `exempt` or a panel to `ignore` needs a reason a player would accept, written beside the entry.
- A report about space, scrolling or hidden content becomes a guard on the audit.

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

- 2026-12-21: first version, from the layout audit method, the UX designer's and art director's charters, and the owner's review rule and reference screen decisions of 2026-11-24.
