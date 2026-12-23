# Iteration 5 design: the layout and reading of the month (P5-7)

Elif, UX designer, Design stage, work package P5-7, decision D-126 (the month as staged visual scenes, one decision each). Base: `dev` at 384d97f. Read for it: the goals as set after the forecast, the advocate's forecast and the architect's plan (both on dev), the layout and ui-references guidelines, Genesis's design guideline, the layout audit config and kit, the iteration 4 layout design (`runs/iter-04/design-layout.md`, rules L-1 to L-20) and scale design (`runs/iter-04/design-scale.md`, D-87), the baseline notes of Victor, Maya, Dan, Ruth and Priya, and the UI source the month touches (`desk/YourMove.tsx`, `PhoneMonth.tsx`, `StateBand.tsx`, `scenes/ResultCard.tsx`, `lib/layout.ts`, `lib/budget.ts`, `lib/numbers.ts`, `lib/goals.ts`). No product code changes here.

This document is the plan the art director's two directions and the build follow for where things sit, what is read first, what is one tap away, and what the audit measures. The look (colour, type, art, motion) is the art director's; the month's rules are the game designer's; the words are the content consultant's. Where I depend on one of them, the assumption is marked **[A-n]** (section 2) and the question is in section 9.

## 1. In short

- **One scene, one decision, the ask first.** Every scene of the month reads in the same order at every size: the picture (the lead), a kicker of at most 6 words, the ask (a question of at most 14 words, at most 2 lines on a phone), the background button, the three answers, Next. **At most 3 short lines of text before the first answer** (kicker 1, ask 2), at most 24 words. Nothing else is shown before the decision by default.
- **Background and the full sentence are one visible tap away, in the same place on every scene**: a labelled button directly under the ask. It opens the whole situation in whole sentences (never cut with three dots), who is who, each answer in full, and the terms on a treaty question. Once opened it stays open for the rest of the game until closed (Ruth opens it once). Helps and hurts stay on each answer, naming the goals (Priya).
- **The answers are always in the first view, at every size**, never under a bar. A new audit region `answers` and two rules measure it everywhere, the phone and the short screen included.
- **The short screen 720x450 is a size with its own rule, not an exemption**: one pinned line (the state, at most 12% of the height), everything else in the page flow, the answers in the first view, keyboard focus starting on the first answer and never under anything.
- **The scaling rule is settled**: a screen larger than the reference is scaled by its short side (D-87). A screen of the reference shape then shows the reference layout, larger. A wider shape (3440x1440) is not the reference scaled up: the width left after scaling goes to more columns inside the same regions, overlays included, never to empty sides. Every screen and every overlay from 1920 wide uses at least 0.85 of its width.
- **Capital is a resource you can see**: in the state band, a row of diamonds with its figure ("◆ 3 of 6"), the income beside it, a cost seal on every action, a preview of what a choice leaves, an unaffordable card that says what it needs and offers the fix on the card, and "how to get more" in the capital panel one tap from the band.
- **One figure for one fact**: 15 places show approval today and 10 show the mission's progress (section 6). After: one formatter, the level and the month's change each have one figure everywhere, a move's own effect is always a signed change and never a pair of levels, score points are never called approval, and the goal counts read the same words in the band, the sheet and the result card.

## 2. What I assume about the month (for the game designer to confirm)

- **[A-1] The month is at most three scenes**: the big crisis, the mission move, at most one more card that is new. Everything else (small meetings, routine orders, repeated topics) is one folded stack the staff handle on their defaults, shown with its count and its cost ("Staff handle 4 · free"), one tap to open.
- **[A-2] Every scene has a default answer, and the default is marked on one of the three answers** (a "Staff pick" stamp), not a separate Skip card (ui-references pattern 1: Skip is a named default, not a card among answers). Next without a choice keeps the default. The default is always affordable (the architect's engine change 8.2).
- **[A-3] The mission move is one scene with three order cards** proposed for the goal that most needs it (the map's order cards, W-2), each with its cost and chance, the default marked, and "All orders" one tap away for anything else.
- **[A-4] There is no opening screen of its own.** After "Next month" on the result card the new month opens directly on its first scene; the month's three steps sit in a strip above it. Month 1 keeps the briefing and Take office before it (K-18). A quiet month with no crisis opens on the mission move.
- **[A-5] Capital has no new way to earn** unless the game designer adds one (the architect, section 5.3): "how to get more" shows the income, the carry-over, the cap and what holding keeps. If a way to earn is added, it is one more row in the same panel and a "+◆" seal on the card that earns it; the layout does not change.
- **[A-6] Nothing advances by itself.** Choosing an answer stamps it and moves the focus to Next; the scene changes only on Next (Ruth's never-change list: no timers). The default path is one press per scene (Next, or the key j) and Execute: four presses for a month (K-17, Maya's 15 minutes).

## 3. The reading order and the text budget

### 3.1 Rules for every scene

- **R-1 One lead.** The scene picture is the lead (one looping scene on screen at a time, architect 5.2). The ask is the first text the eye meets after it; the kicker above it is one small line.
- **R-2 The order, at every size**: kicker (who and where, at most 6 words: "Strait of Hormuz · Iran") → ask (at most 14 words, a question: "Iran holds a US tanker. Escort it, talk, or strike?") → the background button → the answers → Next. On wide screens the columns change where these sit, never their order in the page (the screen reader and the Tab key read the same order).
- **R-3 The budget before the first decision**: at most 3 lines of text before the first answer (kicker 1, ask at most 2 at 390 wide), at most 24 words counted in the scene before the first answer's label (kicker, ask, the background button's label). Month 1's first scene adds the goal sentence as one line (two on a phone) above the step strip, because the goal is what the player is judged on (F-02-1); it leaves for the band's Mission button from month 2.
- **R-4 Whole sentences only.** A line on a scene is a written short line (the ask, an answer label) or a whole sentence; nothing is cut with "..." (Salma). A sentence that does not fit goes to the background, whole.
- **R-5 Each answer, the same slots in the same order** (ui-references pattern 1): its label (at most 6 words), its cost seal (◆ n, "Free" or "+◆ n", section 5), then one line of helps and hurts naming the goals ("Helps: voters stay on side · Hurts: Israel on side"; "No goal moves" when none does), then, where there is room, one line of effects with rough sizes and who backs it. The "Staff pick" stamp sits on the default. A mixed answer names both goals, never "Mixed: hurts 1 goal, helps 1" (Priya).
- **R-6 Background one visible tap away, in the same place**: a labelled button directly under the ask on every scene and every size ("Background and the full text ›", words by the content consultant). What it opens: the situation in full, how it got here (the timeline), who is who (each name with one line), each answer's description in full, the terms on a treaty question (Ruth's months 10 to 12), and "Ask your staff". Where it opens: a sheet on the phone, the picture column at 720x450, the context area under the picture at 1920, its own column at 3440; it never covers the answers except as the phone's sheet, and closing it returns the focus to the button. After a player opens it once it stays open on every later scene until closed (remembered per save, like "After each month").
- **R-7 Words first.** Every sign also has words or a shape: helps and hurts carry the words and an up or down shape, the default carries the word "Staff pick", the diamonds of capital carry their figure, goal segments carry the count in words, a blocked answer carries its reason. Never colour or motion alone (Victor).
- **R-8 No timers.** A scene changes on Next; the arrival of the next scene is one move of at most 300 ms (the motion budget), a fade with reduced motion, skippable by the next press.
- **R-9 Anything shown on hover is also shown on focus and on a tap** (the explanation underline, the cost preview, the forecast).

### 3.2 Per screen: what shows by default and what is one tap away

| Screen | In the first view by default | One tap away | Lines before the decision | First focus |
|---|---|---|---|---|
| **The month opening** (the arrival state, [A-4]) | the state band; the step strip: the date and the three steps by name ("1 Tanker seized · 2 Your move · 3 Macron calls · Execute"), each at most 3 words, the current one marked, done ones with a check shape and "done"; the folded stack with its count and cost ("Staff handle 4 · free ›"); the first scene; month 1: the goal sentence | the stack (its items, each with the minister's answer and its effect, one tap to take one yourself), the mission sheet, the calendar ("Meetings you take 0 of 3") | none of its own: today's intro sentence ("This month you have N things...") goes, the strip says it | the first scene's first answer |
| **The crisis scene** | picture; kicker; ask; background button; three answers, each with label, cost seal, helps and hurts, the Staff pick stamp on one; Next ("Next: Your move ›") | background (R-6); what each adviser says and Ask your staff; sizes in numbers ("How much?", W-4: shown in the answer's effects line from 1920 wide); the subject map (shown from 1920 wide) | 3 | first answer |
| **The mission move** ([A-3]) | picture of the goal's subject (the map where it has one); kicker "Your move"; the goal it serves with its figure and state in one line ("Voters stay on side: approval 54%, needs 56% · Close"), which replaces the ask's first line; the ask ("Which move for it this month?"); three order cards (icon, verb and target, cost seal, chance "73%" (K-22), helps and hurts), Staff pick on one; Next | All orders (the catalogue, with its count); the target on the map; the mission sheet (all goals) | 3 (goal line, ask) | first order card |
| **The one more card** (a call, a visit, a meeting that is new) | the caller's portrait (a silhouette with the flag for a real leader, a drawn portrait for a minister) as the picture; kicker ("Emmanuel Macron calls · France"); the ask as what the caller wants ("Macron wants French ships beside yours. Do you commit?"); three answers; "Your call" when the advisers disagree (K-16); the calendar line when the meeting limit bites ("Your calendar: 3 of 3 meetings taken. Let a minister take one to make room", W-6) with the fix as a button; Next | background (R-6, the caller's history with you); advisers | 3 | first answer |
| **Execute** (the last step: check what will happen) | heading; one row per scene (your answer or the Staff pick, its cost, its main effect as the engine forecasts it); the stack row ("Staff handle 4 · free"); the capital line ("◆ 3 now, ◆ 2 spent, ◆ 1 left. Next month ◆ 3, +2"); "If you execute now" (at most 3 bullets); **Execute month N** | each row's Change (back to its scene); the stack's items; the full forecast | 2 (heading, capital line) before the rows | the heading (programmatic, not a Tab stop); then rows' Change, then Execute. Never on Execute itself: executing is not undone, and a second Enter from the last scene must not send the month |
| **The result** (K-1) | the picture that fits the player's own move (the forecast's point 1, art by kind); "You chose: X" or "Left to your staff: X"; the result sentence; the status in words (DONE, DONE AT A COST, FAILED, with the reason); the one big figure with its words and what it is ("+5 from Escort the convoys"); the quote; the mission line with the goal count ("Voters stay on side: approval 57%, needs 56% · On track · 3 of 5 goals on track"); Next month | the numbers, the score and the rest of the month; See everything; the paper | not a decision; at most 7 lines of text in its first view (chose, sentence 2, status, figure, quote, mission) | Next month (as today, praised by Victor) |
| **Map mode** (the same scene, compact) | the scene as the card over the map (the `compact` form of the same component), the same order: kicker, ask, background button, answers with cost and helps and hurts, Next; the map flies to and marks the subject (desktop; the SVG map on phones) | the same as the desk | 3 | first answer |

### 3.3 The keyboard

- **First focus**: when a scene arrives, the focus goes to its first answer. The answers are a group labelled by the ask (`aria-labelledby`), so a screen reader reads the ask, then the answer. Victor found the first answer at the 11th Tab stop every month; after this it is at stop 0.
- **Tab order follows the visual order** (R-2): the background button, the answers, Next; then the step strip and the stack; Shift+Tab goes back up to the band. After a choice the focus moves to Next. After Next the focus moves to the new scene's first answer.
- **Keys** (kept from today's desk, now shown): 1, 2, 3 choose an answer; j and k move to the next and previous scene (j keeps the default: the keyboard's one-press month); B opens and closes the background; Escape closes any sheet, panel or popover and returns the focus to the control that opened it (Victor: Escape did not close Your country, and the focus was lost after Settings); ? lists the keys. M (Desk or Map), N (the ticker) and I stay as they are. From 701 wide each answer shows its number as a small key cap on the card, and the strip's Back and Next show "k" and "j", so the keys are seen, not guessed.
- **The ring**: every control (answers, order cards, the strip, the stack, the band's buttons, Next, Execute, the result's buttons, sheet controls) shows a focus ring of at least 2 px (3 px proposed) with an inner dark line, at least 3:1 against the surface on both sides of it (WCAG 2.4.11 and 1.4.11); never only a colour change of the control, never `outline: none` without the ring. The art director sets its colour against the desk, the cards, the scene art and the paper.
- **Never under a bar**: the page's scroll padding equals the pinned bars' heights (`scroll-padding-top` and `scroll-padding-bottom` set from the band and the phone's bottom bar), so the browser scrolls a focused control clear of every bar. Victor's focus went under the bottom bar from month 1.
- **The title screen** (out of this package's file area, noted for B3): the header before the globe pins in the Tab order, and every pin with a name.

## 4. The sizes

### 4.1 The rule each size keeps, as the audit measures it

Rule ids are those of the proposed config (section 8.2). "Answers" is the new region `[data-region="answers"]`: the current scene's answer or order cards, the default included.

| Size (class) | Who | What the first view holds | Audit rules |
|---|---|---|---|
| **390x844** phone (P) | Maya, Noah, Salma | one pinned top line, the picture band, kicker, ask, background button, all three answers, one pinned bottom button | `answers-in-first-view` (no answer control below the fold), `answers-not-covered` (none under the sticky bars), `collapsed-not-hidden` for the list (the strip or its counted summary) and the state, `focus-starts-on-answers`, `focus-never-covered` |
| **720x450** short (T, new token `low`: 560 px tall or less) | Victor (zoom, keyboard) | one pinned line (the state), the step strip in the flow, the picture column and the scene column side by side, all three answers; Next and the Plan may sit below and are reached by Tab or scroll | the five above, plus `low-one-pinned-line` (pinned bars at most 12% of the height), `low-state-and-scene` (state and item expanded; plan expanded or collapsed into the strip's counted Execute step), the result's sentence and Next in view |
| **1024x768 to 1440x900** (T, L) | Ruth, Olivia, Priya, Ben | as today's rules, with the new scene | today's rules (no inner scroll, no page scroll, nothing below the fold, state visible, not covered) plus the universal `answers-*` and `focus-*` rules |
| **1920x1080** reference (D) | Sam, Leo, Marcus | the whole month's frame with nothing below the fold: state band, step strip, the scene in two columns, the Plan rail with Execute | today's rules, `use-the-width` 0.85, the universal rules |
| **3440x1440** wide (U, the owner's screen, label CEO) | Dan, the owner | the same regions, the scene in three columns, the overlays (result, debrief, paper) in columns | today's rules, `use-the-width` 0.85 for the game **and** for the result, the debrief and the paper (new roots), the universal rules |
| 2560x1440, 3840x2160 (reference shape) | nobody on the panel | the reference layout, larger (D-87) | today's rules, `use-the-width`, the universal rules; the scaled comparison of D-87 when that package is built |

### 4.2 The phone, 390x844

```
+--------------------------------------+
| Apr · ◆ 3 of 6 · Step 1 of 3   State |  pinned, 48 px (today two lines, about 100)
+--------------------------------------+
|                                      |
|      scene art, 2.1 : 1, 186 px      |  the lead
| STRAIT OF HORMUZ · IRAN              |  kicker on the picture's foot
+--------------------------------------+
| Iran holds a US tanker. Escort it,   |  ask, at most 2 lines
| talk, or strike?                     |
| Background and the full text  ›      |  44 px
| +----------------------------------+ |
| | Escort the convoys         ◆ 1   | |  answer, 92 px: label + cost seal
| | ▲ Helps: oil price               | |  helps and hurts, goals named
| +----------------------------------+ |
| | Talk through Oman          Free  | |
| | STAFF PICK · ▲ Helps: allies     | |
| +----------------------------------+ |
| | Strike the boats           ◆ 2   | |
| | ▼ Hurts: world tension           | |
| +----------------------------------+ |
+--------------------------------------+
| [        Next: Your move  ›        ] |  pinned, 64 px, one button
+--------------------------------------+
```

- **Budget**: 48 (top) + 186 (picture) + 88 (kicker and a two-line ask with margins) + 44 (background) + 292 (three answers of 92 and two gaps of 8) + 24 (padding) + 64 (bottom) = 746 of 844 px, about 100 px spare for a three-line ask or a browser's toolbar.
- **The top line** joins today's state line and thing line: the month, capital, the step, and "State ▾" (which opens everything else as today's sheet). The step ("Step 1 of 3") is a button that opens the strip as a sheet: each step to go back to, and the stack with its count. It is the list's counted summary on the phone (class `.see-all`), so `collapsed-not-hidden` still finds it.
- **When the answers do not fit** (a long ask, a fourth answer on a meeting, a short browser window), the scene gives way in this order until they do: (1) the picture band goes to 112 px with the kicker on it; (2) each answer drops its effects line (cost, label and helps and hurts stay); (3) the picture becomes a text header (the kicker alone). Never: the ask cut, a cost or a helps and hurts line dropped, an answer under a bar or below the fold.
- The scene does not scroll to reach its answers. The page may scroll for the opened background sheet, the result's details and the paper (as today, L-15).
- On Execute (its own screen on the phone), Execute is the pinned bottom button with its consequence line; the rows are above it in view.

### 4.3 The short screen, 720x450

```
+--------------------------------------------------------------------+
| Apr 2027 · ◆ 3 of 6 · Approval 54% · Mission 3 of 5 on track  Menu |  the one pinned line, 40 px (9%)
+--------------------------------------------------------------------+
| Step 1 of 3: Tanker seized · Your move · Macron calls · Execute  j›|  strip, in the flow, 32 px
| +---------------------+  Iran holds a US tanker. Escort it, talk,  |
| |                     |  or strike?                                |  ask, 2 lines
| |  scene, 240 x 135   |  Background and the full text  ›   (B)     |  32 px
| |                     |  [1] Escort the convoys            ◆ 1     |  answer, 72 px
| +---------------------+      ▲ Helps: oil price                    |
| STRAIT OF HORMUZ · IRAN  [2] Talk through Oman             Free    |
|                              STAFF PICK · ▲ Helps: allies          |
|                          [3] Strike the boats              ◆ 2     |
|                              ▼ Hurts: world tension                |
|                          [ Next: Your move  › ]                    |
+--------------------------------------------------------------------+
  (below the fold, in the flow: the Plan in its bar form, Execute on the last step)
```

- **The rule**: at 560 px tall or less and 701 wide or more, **one pinned line only** (the state band folded to one line: month, capital, approval, the mission count, Menu); the step strip, the Plan bar and Execute are in the page flow, not pinned (Victor's first change: "do not pin the step bar and the bottom bar, fold the top bar to one line"). The page may scroll; the answers never need it.
- **Budget**: 40 (pinned) + 32 (strip) + 16 (padding) + 56 (ask with margin) + 32 (background) + 228 (three answers of 72 and two gaps of 6) + 40 (Next) = 444 of 450 px. If Next does not fit, it is the first thing below the answers, and the scroll padding brings it into view when the focus reaches it.
- **Two columns**: the picture column (240 px, the scene at 16:9, the kicker under it) and the scene column (about 430 px, at the 17 px body about 50 characters a line, so a 14-word ask is 2 lines and an answer label 1 line with its seal). The background opens in place of the picture column (Close returns the focus to its button), so the answers stay in view while Victor reads.
- **Keyboard**: the first focus on answer 1, the key caps on the cards, j and k on the strip, the ring on every control, nothing pinned but the top line, so nothing can cover the focus except that line, which the scroll padding clears.
- **Map mode at this size**: the scene card takes the left 45% of the height below the line (the same order and rules), the map the rest; Victor's 75 px strip goes.
- **The result at this size**: the picture on the left third, the result text and Next on the right, Next in view and focused.

### 4.4 The reference, 1920x1080

```
+----------------------------------------------------------------------------------------------------+
| STATE  President of the United States · Month 4 of 12 · April 2027 · Mission: Hormuz · 3 of 5 on track  Open › |
|        Political capital left ◆◆◆◇◇◇ 3 of 6 (+2 a month) Explain · Orders 0 of 6 · Approval 54% ▼3 ...  Desk|Map Menu|
+----------------------------------------------------------------------------------------------------+
| STEPS  [1 Tanker seized] [2 Your move ✓ done] [3 Macron calls] [Execute ◆ 1 left]     Staff handle 4 · free ›  |
+-------------------------------------------------------------------------+--------------------------+
| SCENE (item), 1520 px                                                   | PLAN (rail, 25rem)       |
| +-------------------------------+  STRAIT OF HORMUZ · IRAN              | What will happen         |
| |                               |  Iran holds a US tanker. Escort it,   | 1 Tanker: Staff pick     |
| |   scene art 16:9, 670 x 377   |  talk, or strike?                     | 2 Your move: Airstrike ◆2|
| |                               |  Background and the full text ›       | 3 Macron: Staff pick     |
| +-------------------------------+  [1] Escort the convoys        ◆ 1    | Staff handle 4 · free    |
| subject map (or the background    |  ▲ Helps: oil price · cuts oil +$6 |                          |
| when it is open: same place on    |  [2] Talk through Oman         Free  | ◆ 3 now, ◆ 2 spent,      |
| every scene)                      |  STAFF PICK · ▲ Helps: allies      |   ◆ 1 left; next ◆ 3     |
|                                   |  [3] Strike the boats          ◆ 2   | If you execute now: ...  |
|                                   |  ▼ Hurts: world tension · +6       |                          |
|                                   |  Your advisers: Defense backs 1 ›  | [ Execute month 4 ]      |
|                                   |  [ Next: Your move › ]             |                          |
+-------------------------------------------------------------------------+--------------------------+
```

- **The List becomes the step strip** at every size (the region `list`, always expanded): with at most three scenes a 20rem list column repeats the strip, and its width goes to the scene. The stack's button keeps the class `.see-all` and a count, so the audit's summary selector and the guards that open the list still find it (B3 keeps the selector contract, architect 7.2).
- **The scene in two columns**: the picture (about 44%) with the subject map under it, which the background replaces when open; the ask, the background button, the answers (about 120 px each: label and seal, helps and hurts, effects with sizes and backers) and Next in the other column. Nothing below the fold, no inner scroll (today's rules).
- **The Plan rail** keeps its order (L-9): what will happen (one row per scene, the stack row), the capital line, "If you execute now", Execute. One Execute on screen (L-16).
- Root 16 px, body 17 px, the ask at about 24 px, the text floor 15 px (L-17).

### 4.5 The wide monitor, 3440x1440

```
+---------------------------------------------------------------------------------------------------------------------------+
| STATE, one line: who · month · mission 3 of 5 on track | ◆◆◆◇◇◇ 3 of 6 (+2) Explain · orders · meetings | approval · stability · tension · score |
+---------------------------------------------------------------------------------------------------------------------------+
| STEPS  [1 Tanker seized] [2 Your move] [3 Macron calls] [Execute]                                     Staff handle 4 · free ›|
+--------------------------------------------------------------------------------------------------------+------------------+
| SCENE, three columns                                                                                    | PLAN (rail)      |
| +-----------------------------+   kicker, ask, background ›          | subject map, marked and pointed   | what will happen |
| |   scene art 16:9            |   [1] answer: seal, helps/hurts,     |                                   | capital line     |
| +-----------------------------+       effects with sizes, backers    | the background, when open         | if you execute   |
| how it got here (timeline)        [2] ...   [3] ...                  | your goals in this call           | [Execute month 4]|
|                                   advisers' voices; Next             |                                   |                  |
+--------------------------------------------------------------------------------------------------------+------------------+
```

- **Same regions in the same places as 1920**, scaled by the short side (section 4.6), and the width left over goes to a third column in the scene: the picture and how it got here | the ask, the answers with their detail lines and the advisers' voices | the subject map, the background when open, your goals in this call. Lines never grow past the reading width (L-4: 38rem).
- **The overlays use the width** (Dan: "most screens are a strip in an empty field", the owner's RS-008):
  - The result card: the picture of your move (about 45%) | your choice, the sentence, the status, the big figure, the quote, the mission line, Next (about 25%) | the rest of the month as outcome cards in two columns and the paper's lead (about 30%). The numbers and the rest of the month are open by default here (today's L-12 rule for tall wide screens), so nothing waits behind a tap that has room.
  - The debrief: its pages as a grid of columns (L iteration 4: `minmax(26rem, 1fr)`), not one page in the middle.
  - The paper: newspaper columns of 22rem (six at this size), Continue in view.
  - Each overlay passes `use-the-width` at 0.85 (new roots in the audit, section 8.2).

### 4.6 The scaling rule, settled against the layout guideline

The guideline says: "Larger screens show the reference layout scaled up (2560 by 1440, 3840 by 2160), checked by an automated comparison; the owner's ultrawide (3440 by 1440) is checked by name." It comes from D-87 (iteration 4's scale design, not built yet: F-05-21 is open). The goal C4 says: "on a wide monitor the screen uses the space and is not the reference layout scaled up". The architect flagged that the two read against each other. My reading, which both keep:

1. **A screen larger than the reference is scaled by its short side.** 1440 tall is the 1080 layout times 1.333 (D-87's rule `s = min(width / 1920, height / 1080)`, at least 1). Until D-87's zoom is built, the root size by the short side (L-3) does the same for type and spacing.
2. **A screen of the reference's shape (16:9) then shows the reference layout exactly, larger**: 2560x1440 and 3840x2160. This part of the guideline and of D-87 stands.
3. **A screen of another shape is not the reference layout scaled up.** The 3440x1440 ultrawide is 2580 design pixels wide after scaling, 660 more than the reference. It keeps the same regions in the same places and spends those 660 pixels on more columns inside them (the scene's third column, the result card's third column, the paper's columns), never on empty sides, a centred strip or longer lines. This changes the earlier answer on purpose for other shapes, as the advocate asked the spec to say (forecast, C4 note); for 16:9 nothing changes.
4. **Every game screen and every overlay from 1920 wide uses at least 0.85 of its width.** Today the audit measures that for the game screen only; the result, the debrief and the paper join it.

The measure: rule 2 by D-87's comparison check once that package is built; rule 3 by the `data-form` of the scene (three columns at 3440, AC-L13 style) and rule 4 by `use-the-width` on every root. The proposed guideline text is in section 8.1.

## 5. Capital and costs

### 5.1 Where the resource sits

- **In the state band, first in "This month"**, at every size: "Political capital left" (the band's words today, pinned by `triage-iter4.spec.ts`), a row of diamonds, filled for what is left and hollow up to the cap, and the figure beside them: "◆◆◆◇◇◇ 3 of 6". The diamonds carry the figure, never replace it (forecast point 4). Beside it the income in words, "+2 a month" (3 in a Flashpoint, +1 on Analyst, from `pcIncome`), and Explain.
- Phone and short screen: "◆ 3 of 6" on the one pinned line (the label in its accessible name), the diamonds and the income in the State sheet or from 701 wide.
- **One figure during the month: what is left after this month's choices** (the band's rule today, `budgetStatus().pc.left`), the same figure in the band, the Plan's capital line and the Execute screen. Sam saw 5 in the bar and 6 in the panel; F-05-29 counts five counters for one resource. After: the band shows "left"; the capital panel shows the breakdown that adds up to it; nothing else shows a capital figure.

### 5.2 How a cost shows on an action

- **A cost seal on the card face, top right, on every action**: crisis answers, the mission move's order cards, the one more card's answers, orders in All orders and on the map (one component, today's `CardCost` from the order cards, shared by the desk and the map: one component per concept). It reads "◆ 2", "Free" in words (never blank), or "+◆ 1" for an answer that gives capital. The default answer has its seal too.
- **The preview where the budget is**: when an answer has the focus or the pointer, the band shows what choosing it leaves: the diamonds it would take turn dashed and the figure reads "3 → 1" (with words in its accessible name: "choosing this leaves 1 of 6"). On a choice the seals fly from the band to the card (today's `SealFlight`, 280 ms, a fade with reduced motion) and the figure counts down. This replaces today's "(◆ 1 more than leaving it)" on the card: the card shows its own cost, the band shows what is left.

### 5.3 An action the player cannot afford

The game's goal: never block without a reason (K-7). Choose on an unaffordable answer did nothing and said nothing in round 4 (Ruth, Noah, Maya, Priya).

- The card stays fully readable (text at AA contrast, not greyed out), with its seal and a lock shape: "◆ 3 · you have ◆ 1".
- One line on the card says what it needs, in words: "Needs ◆ 2 more."
- **The fix is on the card**, as a button when there is one: "Drop Airstrike on Iran (frees ◆ 2)" (today's `CapitalFix`), one per own order that would free enough; when nothing can be freed, the line says when it can be: "You get ◆ 2 next month."
- Pressing it (click, Enter or its number key) never does nothing: the focus moves to the fix and a polite live region says "Needs ◆ 2 more: drop Airstrike on Iran, or keep the Staff pick."
- A meeting the calendar blocks shows the calendar (W-6), never a grey answer with an unexplained reason (Maya's quit point).

### 5.4 Where "how to get more" lives

- **The capital panel**, one tap from the band (Explain), and from any "Needs ◆ n more" line ("How capital works ›"). One glance, one row each, the figures from `capitalOutlook`:
  - You have ◆ 3
  - This month's choices spend ◆ 2 (the rows: which answer or order costs what)
  - Left at Execute ◆ 1
  - Next month +2 → ◆ 3 (3 in a Flashpoint, +1 on Analyst)
  - The most you can hold: ◆ 6; more is lost
  - How to get more: **[A-5]** today, the monthly income and what you keep by not spending ("Keep ◆ 2 for next month by taking the Staff pick"). If the game designer adds a way to earn, it is a row here ("Earn: ..."), and the card that earns shows "+◆ n".
- The Execute screen repeats the one capital line ("◆ 3 now, ◆ 2 spent, ◆ 1 left. Next month ◆ 3, +2"), today's `capitalLine`.

## 6. One figure for one fact

The facts, each with one figure and one label that says which fact it is:
- **the approval level** at a moment (54%),
- **the month's change** (the difference of the shown levels, "+7", as `shownDelta` computes it),
- **the parts of the month's change** (your choices and everything else, adding up to it, as `splitMonth` computes it),
- **one move's own effect** (a signed change measured around that move, "+5 from Escort the convoys"),
- **a forecast** (what an answer is expected to do, before the choice).

One formatter (in `lib/numbers.ts`, B4) prints every approval figure: a whole number with "%", the same rounding as the engine's text (`Math.round`). Levels belong to the month; a move's effect is always a signed change, never a pair of levels (`numbers.ts` already says so for cards; the outcome cards and the engine's chronicle line do not keep it).

### 6.1 Approval: where it shows today, and the one figure after

| # | Where | Today | After |
|---|---|---|---|
| 1 | State band (1280 wide and up) | "Approval 54% ▼3" (level, last month's change) | the level; ▼3 is the month's change, the same figure as the result card's month line and the paper |
| 2 | State band's Your country panel (tablet) and the phone's State sheet | the same | the same as 1 |
| 3 | Result card, the big number | "+5 Approval", the move's own effect, with the word only | "+5 from Escort the convoys": the move's effect, labelled as the move's; shown only when approval is what the move moved most |
| 4 | Result card, the month line | "approval 50 → 57% (+7: all your choices together +5, everything else +2)" | "Approval 50 → 57% this month (+7): your choices +5, everything else +2". 57 is the band's figure, +7 the band's and the paper's |
| 5 | Result card, the mission line (an approval goal) | "Mission: approval 50 → 57%, needs 56%." | "Voters stay on side: approval 57%, needs 56% · On track": the band's level, the state in words |
| 6 | Mission sheet, a goal's row | "approval 57%, needs 56%" and last month's change | the same figures as 1 and 4 |
| 7 | The briefing before Take office | goal chips with now and need; "Approval 54% · Stability 61%" | the same formatter as 1 |
| 8 | Answer cards: effect words and "How much?" sizes | "Approval +2" (the engine's effect value, which is a forecast) | labelled as a forecast ("about +2"); the result card's details list expected beside what happened, so a difference always has a row and a reason (ui-references pattern 2; Maya's "promised +5 to +7, gave +1") |
| 9 | Debrief, the highlight's stats | "Approval 50 → 57" | the same as 4 |
| 10 | Outcome cards and the chronicle line of a move | "approval 53% to 58%" (a move's effect as two levels, while the month ended at 63: Ruth's four figures) | the move's effect as a signed change: "approval +5"; the levels only on the month's lines (an engine text change in `chronicle.ts`, fingerprinted, so B1 or B4 regenerates the benchmarks) |
| 11 | The paper, "Your month in ..." | "Approval +7" | the same +7 as 4, with the level: "Approval 57% (+7)" |
| 12 | Engine prose: an order's narration ("approval 57"), the advisers' why ("approval needs 56%+, now 55%"), crisis text ("Your approval is 54%") | whole numbers when written | unchanged words; the same rounding as the formatter, so "now 55%" is the band's figure at the month's start |
| 13 | The reveal, Public approval caption | "start 56 · low 65 · high · end": the low and high leave out the start (Priya's "start 56, low 65"); the engine's own caption includes it | the low and high include the start, as `reveal.ts` already computes for its sentence (recorded as a finding) |
| 14 | Why your score moved, and the reveal's score parts | the score part (points out of 50) labelled "Approval" | never the bare name of a stat: "Support points 21 of 50" or the words the content consultant chooses, with the glossary (B1) |
| 15 | A goal at its threshold | the engine sends 49.96 rounded to 50.0, the screen shows "50%, needs 50%" and the goal reads Off track | **the goal tests the figure the player sees** (the whole number; one line in `objectives.ts`, fingerprinted), so the shown figure and the state never disagree. The game designer decides (section 9); the fallback is the screen showing "just under 50%" at a threshold |

### 6.2 The mission's progress: where it shows today, and the one figure after

| # | Where | Today | After |
|---|---|---|---|
| 1 | State band, Mission button | "Mission: Hormuz · 3 of 5 goals on track" (a Term: "Month 2 of 12") | unchanged: this is the one count, "3 of 5 goals on track" |
| 2 | Mission sheet, header | "3 of 4 on track · month 2 of 12" | "3 of 4 goals on track", the band's words; the month on its own line |
| 3 | The desk list's foot, "Your mission" | "Your mission: month 2 of 12" with each goal's state word | goes with the list column (the strip replaces it); the mission move scene shows its goal with its figure and state |
| 4 | Result card, the mission line | "Mission: approval 50 → 57%, needs 56%" with coloured segments (colour only, hidden from screen readers) and the STEP ACHIEVED stamp | the goal's line (6.1, row 5) and the count "3 of 5 goals on track" in words; the segments get a shape per state (filled, half, hollow, cross) |
| 5 | Month 1, the goal sentence above the crisis | the goals in a sentence, no figure | unchanged (no progress figure: the goals) |
| 6 | The briefing before Take office | goal chips with a state and now and need | the same state words and figures as the sheet |
| 7 | Answer cards, the mission tags | "Helps: ...", "Hurts: ...", "Mixed: hurts 1 goal, helps 1" | each goal named on both sides (R-5) |
| 8 | Advisers' why lines | "Mission: approval needs 56%+, now 55%." | the sheet's figures |
| 9 | The month's own progress | the bar's "2 of 6: Xi Jinping calls / 1 done, 5 to go"; on the phone "1 of 8" beside "0 of 7 done" (Maya), "1 of 8" beside "7 to go" (Victor): read as the mission's progress | the strip: "Step 1 of 3" with the named steps and their done marks; the stack has its own count; one counter per list |
| 10 | The end's verdict | "Mission complete" over a grade C; "Mission failed", grade D with 4 of 5 goals met | the verdict states the band's count ("4 of 5 goals held"); the grade's fairness is the game designer's (forecast section 6, point 8) |

## 7. Keep list rows this layout touches

| Row | How |
|---|---|
| K-1 result card | preserved; led by the player's own move (changed on purpose, the forecast's point 1); uses the width at 3440 |
| K-2 the paper | preserved, dark on a pale page; columns at 3440 |
| K-5 helps and hurts on answers | preserved on every answer; each goal named (changed on purpose) |
| K-7 reasons on blocks | restored: an unaffordable card says what it needs and offers the fix |
| K-10 mission goals and bar | restored by one figure and one count |
| K-11 stamps | preserved: YOUR PICK on a choice, Staff pick on the default |
| K-12 callbacks | preserved on the result card |
| K-15 numbers with from and to | preserved; levels and a move's change kept apart |
| K-16 Your call | preserved on a scene where the advisers disagree |
| K-17 staff picks, one tap | changed on purpose: the default on every scene, one press each (Next or j); the stack is one tap ("Staff handle 4"); the smoke's path changes with the smoke |
| K-18 briefing | moved: one visible tap on every scene, not only the title |
| K-19 scene art | preserved as each scene's lead |
| K-20 approval graph | preserved; its caption fixed |
| K-22 forecast and chance | preserved on the mission move's cards and labelled as forecasts |
| K-24 NO UNDO | preserved, unchanged |
| W-4 How much? sizes | preserved: numbers in the answer's effects line from 1920, one tap below |
| W-6 calendar | preserved on the meeting card and in the band |
| W-10 large text, no timers | preserved (R-8) |

## 8. Proposed changes: the layout guideline, the audit and two guards

The architect edits the guideline itself; B3 owns `layout-audit.config.mjs` (architect 7.1). These are my proposals.

### 8.1 The layout guideline (`docs/guidelines/layout.md`)

Replace the second bullet of "The reference screen":

> - **A screen larger than the reference is scaled by its short side** (1440 tall is the 1080 layout times 1.333, D-87). A screen of the reference's shape (2560 by 1440, 3840 by 2160) then shows the reference layout exactly, larger, checked by an automated comparison. A screen of another shape (the owner's 3440 by 1440 ultrawide, checked by name) is not the reference layout scaled up: it keeps the same regions in the same places and spends the width left after scaling on more columns inside them, overlays included, never on empty sides, a centred strip or longer lines.

Replace the third bullet ("Other shapes ... are the screen-size pass") with:

> - Other shapes (390 phone, 720 by 450 short screen, 1024, 1366, 1440) are the screen-size pass. Customers always play on their own device; the reference screen is never a reason to move one.

In "Use the screen, hide nothing", change "A wide screen uses its width (at least 0.85 of it at 1920 and wider)" to "A wide screen uses its width: at least 0.85 of it at 1920 and wider, on the game screen and on every overlay (the result, the debrief, the paper)", and add:

> - **The current decision's answers are in the first view at every size**, never below the fold or under a pinned bar.
> - **A short screen (560 px tall or less) pins one line only**, the state, at most 12% of its height; everything else is in the page's flow, which may scroll. This is the short screen's own rule, not an exemption from the laptop rules.

Add a section:

> ## Keyboard and focus
>
> - When a decision arrives, the focus is on its first answer, and the answers are labelled by the question.
> - The Tab order follows the visual order; every control shows a focus ring of at least 2 px at 3:1 against the surface; no focused control is covered by a pinned bar (the page's scroll padding equals the bars).
> - Escape closes any sheet or panel and returns the focus to what opened it. Every shortcut is shown on the control it presses.

Add to "The layout audit": "The audit's sizes include the short screen (720 by 450) with its own rules, and the keyboard rules are measured by Tab from the first focus." Change log line: the short screen's rule, the answers in the first view, the keyboard rules, and the scaling rule read for screens of another shape (iteration 5, from the UX designer's layout design).

### 8.2 The audit config (`layout-audit.config.mjs`, B3)

```js
export const VIEWPORTS = [
  { width: 3440, height: 1440, label: 'CEO' },
  { width: 390, height: 844 },
  { width: 720, height: 450, label: 'short' },   // new: Victor, keyboard
  // ... the other six as today
];

// game.regions: add the current decision's answers (B2 puts the attribute on the answers' group)
{ id: 'answers', selector: '[data-region="answers"]' },

// game.rules: add
// every size: the answers in the first view and under nothing (the phone's sticky bars included)
{ id: 'answers-in-first-view', check: 'below-fold', regions: ['answers'] },
{ id: 'answers-not-covered', check: 'occluded', regions: ['answers'] },
// the short screen: one pinned line, the state and the scene on screen, the Plan on screen or in the strip's counted Execute step
{ id: 'low-one-pinned-line', check: 'pinned-height', max: 0.12, when: { minWidth: 701, maxHeight: 560 } },
{ id: 'low-state-and-scene', check: 'collapsed-not-hidden', regions: ['state', 'item', 'answers', 'plan'], when: { minWidth: 701, maxHeight: 560 } },
// the keyboard, every size
{ id: 'focus-starts-on-answers', check: 'first-focus', regions: ['answers'] },
{ id: 'focus-never-covered', check: 'focus-path', steps: 12 },

// the plan region's summary at a short screen: the strip's Execute step with its count ("Execute · ◆ 1 left")
{ id: 'plan', selector: '[data-region="plan"]', summary: '[data-step="execute"]' },

// result.rules: add
{ id: 'use-the-width', check: 'used-width', when: { minWidth: 1920 }, min: 0.85 },
{ id: 'result-visible-everywhere', check: 'collapsed-not-hidden' },   // the sentence and Next at every size, 720x450 and 390 included

// new roots, with the same used-width rule from 1920: the debrief and the paper
export const debrief = { root: '.db-root', /* regions, content */ rules: [{ id: 'use-the-width', check: 'used-width', when: { minWidth: 1920 }, min: 0.85 }] };
export const paper = { root: '.chronicle', /* regions, content */ rules: [{ id: 'use-the-width', check: 'used-width', when: { minWidth: 1920 }, min: 0.85 }] };
```

Three checks are new and generic, so they belong in the kit (`devloop/kit/layout-audit.mjs`), with a test each; until the kit has them, a guard script measures the same with the same code:
- `pinned-height`: the union of the vertical extents, inside the viewport, of visible elements whose computed position is fixed or sticky and that touch the viewport's top or bottom edge, divided by the viewport height; a violation above `max`.
- `first-focus`: after the state is reached, `document.activeElement` is inside one of the listed regions.
- `focus-path`: from the first focus, press Tab `steps` times; at each stop the focused element's centre is inside the viewport (after the browser's own scroll), `elementFromPoint` at its centre is it or inside it, and it shows a ring (computed outline not `none` and at least 2 px wide, or a box shadow); a violation names each stop that fails. It needs the page's keyboard, so it runs in `auditViewports` after the measurement, not inside `measureLayout`.

The names of the debrief's and the paper's roots are B4's; the selectors above are placeholders. No entry goes into `exempt` or `ignore` for any of this.

### 8.3 Two guards for the reading budget (B2)

- **The text budget**: in the scene region, before the first answer's label in page order, at most 24 words, at most 3 rendered lines (the sum of the text blocks' heights over their line height), at every audit size, on a month 1 crisis, a meeting month's call and the mission move.
- **Whole sentences**: no ellipsis ("..." or the single character) inside the scene region or on an answer card, at every size.

## 9. Open questions

**For the art director (Amara)**
1. The picture's crops: 2.1:1 on the phone band (186 px, and 112 px when the scene gives way), 16:9 at 240 px wide at 720x450, 16:9 at 670 px at 1920. Can each scene keep its subject inside a safe area for all three?
2. The capital diamonds (filled and hollow), the dashed preview, the cost seal ("◆ 2", "Free", "+◆ 1") and the lock: one family, shared with the order cards.
3. The focus ring's colour and width against the desk, the cards, the scene art and the paper (at least 3:1 on both sides).
4. The step strip's look, now that it replaces the list column at 1920 and up.
5. The answer card's anatomy at its four heights (72, 92, about 120, about 160 px), with the Staff pick stamp, the key cap and the helps and hurts shapes.
6. The result card at 3440 in three columns, and art that fits the player's own move.
7. Portraits: silhouettes with flags for real leaders, drawn portraits for the ministers (architect 5.2).

**For the game designer (Tomas)**
1. [A-1] and [A-2]: at most three scenes, and the default marked on one answer with no separate Skip card? Does "leave it open" stay a choice different from the default?
2. [A-3]: the mission move as three proposed orders, All orders one tap away?
3. [A-5]: is there a new way to earn capital? If so, which card earns it, so it gets its "+◆" seal and its row.
4. The goal at its threshold (6.1, row 15): may the goal test the whole number the player sees?
5. The folded stack: does it ever cost capital ("Staff handle 4 · ◆ 1")?
6. [A-6]: no auto-advance after a choice, one press per scene. Agreed?

**For the content consultant (Hana)**, as the budget her words fill: kicker at most 6 words, the ask at most 14 words and a question, an answer label at most 6 words, the background 2 to 4 whole sentences plus who is who and the terms; the background button's label; the score part's name instead of "Approval" (6.1, row 14).

**For the architect (Ingrid)**: is D-87's zoom built in this iteration (B3)? If not, 2560 and 3840 keep today's arrangements with the root by the short side, which already meet the used-width rule, and the scaled comparison waits for it.

## 10. Risks

- The three new audit checks are kit work. Until they exist, the guard script carries them; without either, the short screen's rule is only a picture.
- Merging the list into the strip touches the selector contract (`[data-region="list"]`, `.see-all`, `.lrow`): B2 and B3 keep the attributes on the strip and the stack or rewrite each guard in the same package (architect 7.2, D-35).
- Remembering an opened background could make the phone's scene longer after the first open; on the phone the background stays a sheet (never inline), so the rule does not move the answers there.
- The phone budget leaves about 100 px at 390x844. A real phone's browser toolbar takes about as much; the compaction steps (4.2) carry the rest, and B3 checks once at 390x700 by hand.
