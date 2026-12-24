# Iteration 5: the layout ruling for the frame (B3)

Elif, UX designer, Build stage, work package P5-12. Base `dev` at 6d61af5; the package read is `build5-b3` at e4b06ac (read only). It answers the seven points the frontend engineer left at 46 of 51 guarded findings, so the frame can pass its layout gate. Read for it: my layout design (`layout.md`), the layout guideline, the design review (sections 3, 4 and 8), the month's rules, the keep list, the gate's evidence (`.verify/regressions/RS-008`, `RS-008-1`, `QA3-S2-1`, `QA4-S2-4`) and the 390x700 shots. I also served build5-b3 locally and measured month 1 at 720x450, 390x844, 390x700, 1024x768, 1366x768 and 1440x900, and month 2 in Map mode at 720x450 and 390x844. Where this ruling and `layout.md` differ, this ruling holds for Build.

## 0. What the measurement shows

- **720x450, month 1**: band 47 px, strip 102 (two rows and a help sentence), goal sentence 109, scene head 45, ask 46, Background 22; the first answer starts at 421 of 450. Each card has a "How much?" row of about 30 px under it.
- **The short screen's page does not scroll.** `body { overflow: hidden }` (App.css) reaches the viewport, so a wheel or a touch moves nothing (scrollY stays 0); only Tab can bring the Plan below the scene into view. The audit then counts controls below the fold as "cut", not "below": month 2 at 720x450 passes `answers-in-first-view` with two of its four answer controls out of view. Once the page scrolls, that state fails too unless the budget below holds.
- **390x844, month 1**: pinned top 165 px (a two-line state line and a 109 px step line with Back, the title, See all and Desk / Map), pinned bottom 175 (the leave line, the "below" cue, Next): 0.40 of the height. The goal sentence is 177 px; each card has a 31 px "How much?" row.
- **1024x768 and 1366x768, month 1**: the scene panel is 505 and 548 px tall and its content about 715 (goal sentence 129; cards narrowed to 247 and 268 px by the "How much?" column beside them; the sentence badge 41). The panel is at its tightest fit (3) at all three desk sizes, 1440x900 included. The band is two rows in month 1; from month 2 Meetings and Defense wrap it to three at 1024, and Your country's figures do at 1366 to 1440. The strip's left text is three lines at 1024.
- **Map mode**: at 720x450 the card gets 240 px between the band and 163 px of Plan bar and strip; on the phone the pinned top (165) and a 233 px bottom (cue, Review, the consequence line, Execute) take 0.47.

The goal sentence is one cause among several. The ruling fixes each, because each point's gate needs all of them.

## 1. The budgets

"First view" is the viewport at scroll 0. An answer is in it when its whole box is above the fold and under no bar. The Skip card counts as an answer (it is in `[data-region="answers"]`).

| Size | Pinned | The first view, in order | When the answers still do not fit, in this order |
|---|---|---|---|
| **390x844, 390x700** (phone, Desk and Map) | top ≤ 64 px (two lines), bottom ≤ 64 (one row): at most 0.2 at 390x844 | the band (the chart in Desk, the map in Map mode, 186 px), the scene head, the ask, Background, the coach line (month 1, new players), the answers and the Skip card | 1. the band to 112 px; 2. the cards fold (`data-fit="2"` on the phone's body: one goal line, no effects line); 3. the band goes |
| **720x450** (short, Desk and Map) | one line ≤ 47 px (0.104) | in the page flow: the strip as one row ≤ 44 px; the scene: the ask, Background, the answers, the Skip card. The scene's kicker and title sit on the chart (or the map) as the lead's caption | 1. the "If you leave it" stamp moves beside the cost seal on the label's line; 2. each goal line folds to one line (the mixed answer's short line, both sides named) |
| **1024x768 to 1440x900** (desk) | band ≤ 104 px (two lines), strip one row ≤ 64 at the bottom | the panel: month 1's goal line, the scene head, the ask, Background, the answers, the Skip card | the fit steps as built, plus: fit 1 folds the goal sentence to one line; fit 2 moves "How much?" into Background; fit 3 makes the sentence badge screen-reader only |

Three things change at every size, because the budgets need them:

- **The coach's first tip costs no height.** Step 1 ("This is your move this month. Pick one.") becomes a one-line pill at the right end of the row that holds Background (at most 28 characters with "1 of 3", for example "Your move: pick one · 1 of 3", words by the content consultant), pointing down to the answers. Where Background ends the ask's last line (720x450) or the row has less than 240 px free, the pill takes one line of its own above the answers (24 px). It never covers a control, and like today it keeps its place, invisible, once done.
- **"How much?" moves into Background where the scene folds.** On the phone, at 720x450 and at fit 2 and 3 on the desk, no card has its own "How much?" link. Background (one tap, the same place on every scene, B) adds a section "How much?" with each answer's sizes, in the answers' order. The cards then take the panel's full width. At fit 0 and 1 the link stays beside each card as built.
- **A skipped or chosen answer's sentence is said once.** At fit 3 and on the phone the sentence badge (`.sel-badge`, what Execute does with this crisis) becomes screen-reader only: the default card's "If you leave it" stamp, the Skip card's sentence and the order slip say the same words on screen.

## 2. Point by point

### 2.1 Month 1's goal sentence and the coach (720x450, 390x844, 390x700)

**Decision.** On the phone and the short screen the goal sentence leaves the scene in month 1, as it already leaves from month 2 (layout R-3): the pinned line's Mission button becomes its home from the first month on those two sizes. It stays findable without costing the scene a line:

- the Mission button is on the pinned line at every moment: at 720x450 it is there today ("Mission · 4 of 5 goals on track"); on the phone it moves from the State sheet to the pinned top, with the target icon of the goal sentence ("◎ 4 of 5 goals on track ›"). It opens the mission sheet: every goal in plain words, with now and need;
- the briefing before Take office keeps the mission and its goals as built (unchanged);
- every answer names the goals it helps or hurts (unchanged).

On the desk (701 wide or more and 561 tall or more) the sentence stays above the crisis (F-02-1): in full while the scene fits at fit 0, and folded to one line as the first fit step (fit 1 and up): "◎ Your goal: all five hold at month 12 · See them ›" (words by the content consultant, one line at 342 px, the panel's narrowest at 1024). "See them" opens the mission sheet; the whole sentence is the control's accessible name.

Why not the other places: a folded line on the scene does not fit at 720x450 at any fit, and on the phone it costs the chart its band (the map that reacts to each pick, praised by all three concept customers); the briefing alone is read once and then gone. The Mission button is on screen every month, and the praised part is knowing the goal and seeing it move, which it carries.

**Per size.** 390x844 and 390x700: no `.mission-line` in the scene; the pinned top's line 2 holds the Mission button. 720x450: no `.mission-line`; the Mission button as today. 1024x768 to 1440x900: the one-line form from fit 1 (at fit 3 today at all three). 1920x1080 and up: in full when the panel has room.

**The phone's pinned top** (needed by this point and point 2), at most 64 px, nothing wrapping at 390:

- line 1: the month ("Month 1"), capital ("◆ 3 of 6"), State ▾;
- line 2: the Mission button, then the step button ("☰ 1 of 3", class `see-all`, its count in its text), which opens the steps sheet: each step to go back to, and the ministers' stack with its count.
- Orders and Your calls move into the State sheet (Your calls is also on the review screen and in the steps sheet); the Desk / Map switch is in the State sheet already, so the step line's copy goes. The step line goes: its title is the scene's own title, its "0 of 3 done" is in the steps sheet, its Back moves into the bottom bar (2.2).

**Files.** `ui/src/components/desk/MissionLine.tsx` (the one-line form and See them; not rendered at P and at the short screen), `ui/src/components/desk/YourMove.tsx` (where it renders), `ui/src/components/desk/Coach.tsx` and `ui/src/lib/coach.ts` (the pill), `ui/src/components/game/scene.css` (the folded form by `data-fit`), `ui/src/components/StateBand.tsx` and `ui/src/styles/state-band.css` (the phone's two lines), `ui/src/components/desk/PhoneMonth.tsx` (the step line goes).

**Measure.** RS-008 `month-1`, `month-1+bg`, `month-1+how` at 390x844 and 720x450 pass `answers-in-first-view`, `answers-not-covered`, `low-state-and-scene` and `focus-never-covered`; the same states at 390x700 are added to RS-008's guard script (the size is not in the config) and pass the answers rules. A UI check: at 390x844 and 720x450 in month 1 there is no `.mission-line` and the Mission button with its count is on screen; at 1366x768 in month 1 the `.mission-line` is one line and See them opens the mission sheet; the first answer's top is the same with the coach on and with the coach done.

### 2.2 The phone's Skip card under the bottom bar (month 2, third step)

**Decision.** The phone's pinned bars shrink to the budget (top 64, bottom 64), and the scene gives way in layout 4.2's order. Then the Skip card is in the first view at 390x700 and up, and the cue is no longer needed there.

**Per size, both modes.**

- The bottom bar is one row: Back (the arrow with the word as its name, 48 px) and Next ("Next: {title} ›"; after the last step "Review your month ›"). On the review screen it holds the consequence line and Execute, at most 104 px.
- The leave line ("No answer yet. If you leave it ...", D-85) shows only while the Skip card, which carries the same words, is below the bar; it keys on the Skip card, not on the badge (the badge sits after the Skip card and is always lower).
- The cue ("n more answers and Skip below") stays for phones smaller than 390x700 only; at 390x700 and up the budget leaves it nothing to cue.
- The band's give-way gets its missing middle step: 1 the band to 112 px, 2 the cards fold (`data-fit="2"` on `.ph-body`, reusing the desk's fit-2 rules), 3 the band goes.

**Files.** `ui/src/components/desk/PhoneMonth.tsx` (the bar, the leave line's key, the cue's limit, `useBandLevel` with three steps), `ui/src/components/desk/YourMove.tsx` ("How much?" into Background), `ui/src/components/game/scene.css`, `ui/src/styles/layout.css`; the audit config's list summary follows the step button (`.state-band .see-all`) and gains the phone's pinned rule `{ id: 'phone-pinned', check: 'pinned-height', max: 0.2, when: { maxWidth: 700 } }`.

**Measure.** RS-008 `month-2-step3`, `+bg` and `+how` (the latter opening Background's "How much?" section where the link has moved) at 390x844 pass both answers rules; the 390x700 states of 2.1 for month 2's three steps pass them too; `phone-pinned` holds on every phone state; at 390x700 and up no `[data-below-cue]` and no `.ph-leave` is visible on a scene.

### 2.3 Map mode on the two small sizes

**Decision.** Map mode keeps each small size's own layout, with the map in the chart's place. One layout per size is simpler than a second one per mode, and it is what lets the answers fit.

- **720x450**: the page flows as on the desk. The first view: the pinned line, the strip as one row, then the scene card on the left (55% of the width, the rest of the first view's height) and the map on the right; the card's kicker and title sit on the map's foot as its caption. The Plan bar follows below the first view in the page flow, reached by scroll or Tab; the strip's counted Execute step stands in for it (2.7). The layer bar stays at the map's top and wraps to two rows if needed.
- **390x844 and 390x700**: the phone's one tree. The map takes the band's place above the scene and gives way like the band (186 → 112 → gone, 2.2). The bottom bar is the same one row as in Desk mode; Execute is on the review screen in both modes ("Review your month ›" after the last step). Where no scene is open (the review screen) the map takes its full band as today. "Review n recommended" lives on the review screen with Choose all recommended. This retires "and in Map mode" from AC-21: a guard that presses Execute in phone Map mode goes through Review your month.

**Files.** `ui/src/styles/layout.css` (`.game.is-low.mode-map` in the flow, the card at 55%, the caption on the map), `ui/src/components/desk/MapMonth.tsx` (the phone branch uses the desk's bar), `ui/src/components/desk/PhoneMonth.tsx` (`PhoneBottom` without its Map branch).

**Measure.** RS-008 `month-2-map` at 720x450 and 390x844 passes `answers-in-first-view`, `answers-not-covered`, `low-state-and-scene` and `focus-never-covered`.

### 2.4 The band, the result card and the cut cards at 1024 to 1366

**Decision.** From 701 wide and 561 tall the band is exactly two lines; its second line never wraps. What it holds:

- 701 to 1599 wide: capital (label, diamonds, figure; the income "+3 a month" from 1280), Orders, Your calls, Your country ▾, Approval and Stability (from 1280), Tension (labelled "Tension" below 1600). Meetings and Defense go into the Your country popover, under a "This month" heading at its top. Every figure stays one press away (QA1 S3-3); the calendar still shows on the meeting card when it bites (W-6).
- From 1600 wide: as built.

The strip's left text is one line plus its count at every desk size: at 701 to 1279 it reads "1 of 3 · {title}" over "0 of 3 done"; the sentence "Choose or skip each, then check and execute." shows from 1280 only.

**The result card.**

- 1024x768: no change of its own; with the band at two lines (about 34 px back) it no longer scrolls its 25 px.
- 720x450: the card's foot is one row of at most 56 px (Read the paper and Next month, as the design review placed them); See everything stays in the card's body. The element that actually scrolls the card's text carries `scroll-padding-bottom` equal to the foot's measured height plus 8 px (a CSS variable written by a ResizeObserver, as the phone's `--ph-bottom-h`), so every Tab stop is scrolled clear of the foot. The capital line ("◆ 1 left. Next month +3.") sits on its own line, never over the mission segments (it overlaps them today).

**The cut cards** at 1366x768 and 1024x768 (months 1 and 4) come back into the panel by the band, the strip's one line, 2.1's folded goal line and section 1's three changes (no "How much?" column at fit 2 and 3, so the cards take the panel's width; the badge off screen at fit 3).

**Files.** `ui/src/components/StateBand.tsx`, `ui/src/styles/state-band.css`, `ui/src/components/desk/MonthBar.tsx`, `ui/src/scenes/ResultCard.tsx`, `ui/src/scenes/result.css`; the config's result rule `low-pinned-lines` at 0.25 (2.7).

**Measure.** In RS-008's `month-2-desk` states at 1024x768, 1366x768 and 1440x900, the band is at most 104 px tall and the items of its second line share one top (within 4 px). RS-008 `result-card` passes `focus-never-covered` and `low-pinned-lines` at 720x450 and `no-inner-scroll` at 1024x768. RS-008-1 AC-L6, AC-L11 and AC-26 and QA4-S2-4 pass at 1366x768 and 1024x768 in months 1 and 4.

### 2.5 "Your own orders" in the narrow panel

**Decision.** Keep the panel's width (so nothing changes at 3440x1440) and give the order idea card its stacked form inside a narrow panel. When the panel's inline size is under 560 px (a container query on the panel's `item` container): no avatar column (the card already says who proposes it), the art column at 56 px, and the action button ("Choose order", Remove) on its own row under the title, the tag and the why line. The title then gets about 300 px at 1440 (the guard asks 160). This is the phone's stacked form (`month.css`, under 600 px) reached by the panel's width instead of the screen's.

**Files.** `ui/src/styles/month.css` (the container query on `.adv-row.adv-card`); `ui/src/components/orders/OrderCard.tsx` only if the row variant needs a class for the stacked action row.

**Measure.** QA3-S2-1 at 390, 1440 and 1920, months 1 and 2: each title at least 160 px wide (120 on the phone), at most 2 lines (3 on the phone), each card at most 300 px tall. Every guard that opens All orders at 3440x1440 stays green; the panel's width does not change there.

### 2.6 Undo from the folded slip, and the panel's fill at 1920x1080

**Undo.** A skipped step keeps its slip in the folded rail, as an open call does: the folded rail's slips are the open calls and the skipped steps, each skipped one reading "Skipped: press to undo" with the name "Undo: {title}, skipped". Undo is where the player looks after Skip moves the month on, never behind a Show. File: `ui/src/components/desk/Plan.tsx` (`Slips`, `openOnly`). Measure: RS-008-1 "Undo takes the skip back" and "after Choose, Skip and Undo nothing scrolls" at 1024x768, 1366x768 and 1440x900.

**The fill.** The scene panel is a paper sheet over the chart: it takes the height of its content, up to the room it has (`height: auto` with the room as `max-height`), so no empty paper is left at its foot; the fit steps start only when the content passes the room, as now. The chart's camera keeps framing the area between the panel's right edge and the rail at full height: the panel's own height does not move it. File: `ui/src/styles/layout.css` (`.desk-screen.is-atlas > .desk-panel`), and the chart's free-area reader if it reads the panel's bottom. Measure: RS-008-1 AC-L10, the item filled to at least 0.85 at 1920x1080 in month 4 (and every state it measures); the marks' placement test stays green.

### 2.7 The three audit rules the engineer relaxed

1. **A dialog no longer counts as a pinned bar: accepted, for modal layers only.** A modal layer is where the player is, not a bar over the page; its own pinned foot still counts, as she wrote. The kit's exemption keys on `[aria-modal="true"]`, not on `[role="dialog"]`: a non-modal sheet with that role (the phone's Review list today) still counts. The kit's unit test (`tests/devloop/layout-audit.spec.ts`) gets both cases.
2. **At 720x450 the scene rule no longer requires the Plan: refused.** `low-state-and-scene` keeps `plan` (with her `list` added). The layout puts the Plan below the scene and lets the strip's Execute step stand in for it with a count (layout 8.2): the step reads "Execute · ◆ 3 left" (the capital left, the band's figure), so the Plan's summary is in the first view and the region counts as collapsed. File: `ui/src/components/desk/MonthBar.tsx`; at 720x450 the strip's Back and Next show the arrow and the key cap, their words kept as their names, so the row fits.
3. **The result card at 720x450 may pin up to 0.3: refused at 0.3, accepted at 0.25.** The state line (47 px) and the card's own foot as one row (at most 56 px) are 0.23 of 450; 0.3 would let the foot grow back to two rows.

**The short screen's page scrolls.** Not a relaxed rule but the reason the short screen's rules can hold: while the game is in its short form, the page scrolls (`body` overflow-y auto there; `App.css`'s `overflow: hidden` stays for every other size). Measure: at 720x450 a wheel over the scene scrolls the page (scrollY above 0); added to RS-008's guard script.

## 3. Keep list rows

| Row | How |
|---|---|
| K-10 mission goals | changed on purpose on the phone and the short screen: the goal sentence's home is the pinned Mission button from month 1; on the desk the sentence stays, folded to one line when the scene folds |
| K-18 briefing | preserved, unchanged |
| K-28 the map reacts to each pick | preserved: the phone keeps the 112 px band where the goal sentence would have taken it |
| K-30 How much? | moved: into Background where the scene folds (phone, 720x450, fit 2 and 3); beside each card elsewhere |
| K-1 and K-2 result card and paper | preserved; at 720x450 Next month and Read the paper in one row |
| K-5 helps and hurts | preserved; folded to one line, both sides named, only as a last give-way step at 720x450 |
| W-3 Review recommended in Map mode | moved on the phone: the review screen, with Choose all recommended |
| W-6 calendar | moved at 701 to 1599: into Your country's "This month"; on the meeting card as before |

## 4. What this changes in my layout design

`layout.md` keeps its rules; for Build these replace its pictures where they differ: the phone's top is two short lines (4.2 drew one); the short screen's strip is one row and the scene's caption sits on the chart (4.3); Map mode at 720x450 is the card at 55% in the page flow (4.3); phone Map mode has the desk's bar and Execute on the review screen (3.2's Map row); the coach's first tip is a pill; "How much?" moves into Background where the scene folds.
