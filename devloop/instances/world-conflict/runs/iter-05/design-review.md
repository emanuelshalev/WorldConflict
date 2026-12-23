# Iteration 5: the architect's design review (part 1: the month's rules, the layout, the words; part 2: the agreed prototype)

Ingrid, software architect, Design stage, work package P5-9. Base: `dev` at 7fb3475, and the customer advocate's design forecast (`design-forecast.md`, branch design5-concept at aeacd0c), whose three changes this review takes up. Reviewed: `design/month-rules.md` (Tomas, game designer), `design/layout.md` (Elif, UX designer), `design/words.md` and `design/ask-lines.json` (Hana, content consultant), against my Plan architecture (`architecture.md`, sections 3, 4, 7 and 8), the game's CLAUDE.md and guidelines (architecture, layout, ui-references, content, verify-gate), the engine and interface code they name (`turn.ts` `resolveDecisions`, `advisors.ts` `cabinetPick`, `objectives.ts`, `replay.ts`, `src/infra/benchmarks.ts`, `ui/src/lib/glossary.ts`, `lib/month.ts` `leaveText`, `worldGeo.ts`, the layout audit kit), `design/directions.md` with the notes view of direction B, and the concept test notes of Sam, Olivia and Ruth (decision D-127: B, the map-first look). Part 2, the review of the agreed prototype, follows when the lead sends it. No product code changes here.

## 1. In short

- **Part 2, the agreed prototype (section 8): pass.** The map-first prototype at b9aeed8 meets the section 7 checklist at 1440 and wider and in the phone's decision; the layout audit with the game's rules finds no violation on the decision states at six sizes, and no answer to a press runs past 300 ms. Build follows fourteen rules from it (8.3), mostly at 720x450 (the stack, the recommendation, the plan and the focus kept), the chart's labels placed without overlap with a counted rest, and the result's scene and paper kept at the small sizes. Her open questions are answered in 8.4 (the engine's proposals, never padded; month 1 as the month rules say), her four findings have owners in 8.5, and the split grows by about 3 hours (8.6).
- **The three documents fit the architecture and keep the invariants in principle.** The engine work stays deterministic and small (the calendar's own stream, no new draw for a held crisis or an ask), saves stay loadable (optional fields, a rules version), the screen work keeps one component per concept, and every praised pattern is kept or changed on purpose with a reason. What they do not yet do is agree with each other and with the engine in a handful of places. Each is decided in section 4; none needs the owner.
- **Must change before Build** (section 3, thirteen items). The largest: the default and the recommended answer are two answers, not one, and "Staff pick" is a banned phrase; a crisis left open does not take its default in its first month today, it waits one; one rule for every figure, whole numbers by `Math.round`, with the goal testing the figure shown (not rounding down); the call pools of the six asks are not written; in the map-first look the lead is the chart, so the layout's picture slots hold the chart; every motion at or under 300 ms, B's camera flight included; and the facts the content consultant flagged are fixed in Build with a guard each, before Use (the advocate's second change).
- **Balance at 12 games is in band, with little margin at three edges**: guided 87.8 and callpush 88.1 under a ceiling of 90, guided at the capital cap in 42% of months under 45%, and the tension median exactly at its floor of 45. B1 confirms them at 36 games on the built rules, which add what the probe did not have: the asks' own answers, the held third crisis, the screen's meaning of `none` and `staff`, and the rounded goal test (section 2.4).
- **The revised build split** is in `architecture.md`, section 11: B1 the month's rules (about 9 hours), B2 the decision scene and the month's sequence on the chart (about 10), B3 the frame and the measured short screen (about 7.5), B4 the result, the chart's end view and one figure (about 6), B5 the facts in the data, owned by the content consultant in data files only (about 6), integration about 2. Three first commits merge at once: B1's terms and types, B2's tokens and chart contract, B4's formatter. B1, B5 and B3's audit checks can start after this review; B2 and the look of B3 and B4 wait for the agreed prototype.
- **For the owner**: one question, already his by D-119, the cadence of the history update. The layout guideline now carries Elif's change (section 6), with one amendment from the concept test: the key caps show where a keyboard is in use, never on a touch screen (Ruth).

## 2. The review against the invariants

For each document: what holds, what must change before Build, and what the build must prove. The decisions between documents are numbered in section 4 and named here by number.

### 2.1 The month's rules (Tomas)

**Holds.**

- **Determinism.** Every new choice draws from the calendar's own stream (`combineSeed(seed, 900_001 + turn)`) or from nothing: the held crisis keeps the decision it was built with, the line pools are marked used in `director.lastUsed`, earned capital and the sequence draw nothing. The world changes (fewer meetings, earned capital, priced defaults), but deterministically: a different world, not drift.
- **Outcome vocabulary.** R1 leads with an order that ran (DONE, PARTLY, FAILED), never REFUSED or NO_EFFECT, keeps "the war never takes the player's own move", and shows a failure on its own scene with the existing stamps.
- **Replay and saves.** `RULES = 2` stamped on `origin.rules`, `branchRefusal` across versions with a plain sentence, `held`, `goalsPaid` and `report.capital` optional and empty on an old save; a save in progress plays on.
- **Size and shape.** The held crisis lives in a module beside `turn.ts` (`src/core/desk.ts`, his 10.4: yes), earned capital is a pure function in `costs.ts` called from the income phase, the sequence is built in `buildAdvice` with no draw. `turn.ts` and `crises.ts` change only inside responsibilities they have already (the report's own move, the director putting held items back, the four defaults), as the architecture guideline asks.
- **Capital.** One way to earn, a result, bounded by the number of goals, so it cannot loop; "no popularity bonus" kept; each rejected way was measured, not argued (his 5.6).
- **Keep list.** The first card of each month, leaders calling with different lines (widened by the "again" lines), the signing table, Your call, the calendar rule (W-6), reasons on blocks (K-7), callbacks (K-12).

**Must change before Build.**

1. **D1 says "Execute runs every default left open, as today". The engine does not.** Every decision is raised with `deadlineTurn = turn + 1`, and `resolveDecisions` resolves an unanswered crisis only when `world.turn > deadlineTurn - 1`: a crisis left open in its first month waits a month and comes back, and only then takes its default (`leftAnswer` in `gameStore.ts` mirrors it; the desk says "If you leave it, the crisis passes with no effect"). Decision 4.2.
2. **R2 rounds percent figures down; the engine's prose rounds to the nearest.** `Math.round` writes approval in about twenty places (the advisers' "needs 56%+, now 55%", `outcomes.ts`, `crises.ts`, `reveal-text.ts`, `chronicle.ts`), so rounding down on the screen makes the advisers and the band disagree from x.5 to x.99. Decision 4.1.
3. **S3 needs content that is not written.** Six asks, each with at least four call lines and two "again" lines, its ask line and its three answers with their effects. Hana's 33 meeting asks are written for today's call templates (war, hostile, friendly, neutral), and Tomas's table gives each answer's direction ("relations up with him, down with his enemy") but not its numbers. Before B1's commit 5, Tomas writes each ask's answers with their effects and Hana writes the pools as a `calls` section of `ask-lines.json`. Commits 1 to 4 do not wait; a short pool removes calls and never repeats one, so B1 ships what is written by then.
4. **The ask examples name governments by their capital** ("Washington asks: ..."). Hana's rule 4 holds (Salma): "The United States asks: ...".
5. **The stack's words are not the glossary's.** "Let your staff handle it" would replace the `approveAll` term, "Choose all recommended (n)" (D-73, kept on purpose); "Your staff handle the rest" sits beside the meetings term's own "Your ministers take the rest with the usual answer". Decision 4.5.
6. **The harness must mean what the screen does before the 36-game run.** `none` sends every card's default (decision 4.2), `staff` is Choose all recommended on the new sequence (decision 4.5), `guided` is that plus the Chief of Staff's pick on the calls. The 12-game figures were measured with today's meanings.
7. **The Terms ask keeps "demand withdrawal".** Ruth met "no talks while their troops are on your soil" on a call from Iran in a war at sea, and distrusted the rest. The Terms answers are worded so they are true of any war.

**The build must prove.**

- `tests/core/determinism.spec.ts` unchanged and green; the new `tests/core/month-rules.spec.ts` (his 8.1 list) over 24 months in Flashpoint, Term and Legacy, three seeds, `guided` and `none`, kept under 30 seconds of the test step; `tests/core/capital-earned.spec.ts`; the content tests (every default free, every ask valid).
- **Desk and map parity**: `ui-availability` and `ui-orders-parity` with unchanged results; a new test that each of the four reworked defaults shows the cost Execute charges (Free, 0), chosen or left; the mission move's card costs equal the same orders' costs in All orders and on the map.
- **Replay**: `seats-replay` green; a version 1 save loads, plays a month and refuses a branch with the sentence; a new save, and a save holding a crisis, branch equal to their source.
- **Benchmarks**: regenerated once, last in B1, after B5's dated events are on dev (the 2026 Term benchmark seats USA, SAU, ARE and YEM meet them). The fingerprint widens to `meetings.ts`, `advisors.ts`, `crises.ts`, the new `desk.ts` and `data/events/` (his 10.4: `crises.ts` joins, since the defaults and the asks change it). `turn.ts` stays out this iteration: it changes most often, and only B1 touches the engine now; the next Plan decides.
- The rewritten meeting, call, repetition, drama, aftermath and your-call specs each still check their finding (D-35), listed in B1's report.

### 2.2 The layout (Elif)

**Holds.**

- The reading order (R-1 to R-9) and the text budget make the owner's "boring text all at once" measurable at every size, in the page order that Tab and a screen reader follow.
- The answers in the first view at every size as an audit region with two rules, the phone and 720x450 included; the short screen as its own rule, not an exemption (Victor); the keyboard rules and the `focus-path` check.
- The scaling rule (her 4.6) settles the reading I asked for in Plan (my 5.4): a 16:9 screen scales, another shape spends its width on columns, every overlay from 1920 uses 0.85 of it.
- Capital: one figure during the month (what is left), the breakdown in one panel, one cost seal on every action shared by the desk and the map, an unaffordable card that says what it needs and offers the fix (K-7).
- One figure for one fact: the fifteen places approval shows and the ten the mission's progress shows, each with one figure after; score points never called approval.
- The selector contract: the strip keeps `[data-region="list"]`, the stack keeps `.see-all` with its count.
- The audit changes are additions with no `exempt` or `ignore` entry; the three new checks are generic and belong in the kit, with a test each (the kit already supports `when.maxHeight`).

**Must change before Build.**

1. **"Staff pick" is a banned phrase, and it names the wrong answer.** The glossary's `staffPick` term bans `/\bstaff picks?\b/i` (D-71, D-72 chose "Recommended by {role}"). More than a word: the default (`defaultOptionId`, what leaving does) and the recommended answer (`cabinetPick`, which even sorts the default after an equal answer) are two answers and often differ. A month of Next presses that keeps the defaults is the harness's passive month (`none`, 0% wins): the default must never be dressed as advice. Decision 4.3.
2. **The lead is the chart.** In the map-first look (D-127) the stage is the chart, not a scene picture. Her budgets stand with the chart in the picture slot. Decision 4.4.
3. **The text budget keeps the authored title and drops the month.** Her budget left the title out; it is praised content (Hana keeps it). The month is on the state line, so the scene does not repeat it. Decision 4.4: at most 25 words before the first answer's label.
4. **The ask's size at 720x450.** A 90-character ask must fit two lines of the 430 px column, which means type of about 19 px at most, or the budget of 444 of 450 px breaks. B2 proves it on the longest filled ask in the data.
5. **Key caps "from 701 wide" put keyboard hints on Ruth's touch tablet** ("Take the keyboard hints off a tablet"). They show where a keyboard is in use: a fine pointer, or after the first key press. Applied in the guideline (section 6).
6. **The background button is "Background"** (Hana's term; "More", "Details" and "Read more" banned as its label), not "Background and the full text".
7. **The stack line** ("Staff handle 4 · free") is Hana's to word inside the glossary (decision 4.5), with "Free" in the seal (decision 4.7).
8. **The result's used-width rule from 1920**, not only at 3440 as I had it in Plan: accepted. B4 measures today's result card at 1920 first, since it may fail there now.

**The build must prove.**

- The layout audit exits 0 at the nine viewports, 720x450 included, with no new exemption, on desk month 1, a meeting month and Map mode; `pinned-height`, `first-focus` and `focus-path` each with a test in `tests/devloop/layout-audit.spec.ts`, built by B3 in this iteration; the result, debrief and paper roots at 0.85 from 1920.
- The advocate's third change, measured and not drawn: B3 runs the three checks with the current rules on B's decision scenes (the crisis, the mission move, the one more card), each also with Background open and with "How much?" open, and on the result, at 720x450, 1024x768, 390x844 and 1440x900, as states of the RS-008 family's page visits (B2 provides the states).
- The text budget and whole-sentence guards (her 8.3) at the audit sizes on a month 1 crisis, a call month and the mission move, and on the longest filled ask.
- The phone at 390x700 by hand (her risk 4), with screenshots in the package report.
- The guards that click the list (`.lrow .lrow-t`, `.see-all`, `[data-agenda]`) find the strip, or are rewritten in the same package and still check their finding.

### 2.3 The words (Hana)

**Holds.**

- **The ask lines**: 197 asks for 200 decisions (the three outcome-only templates need none), every one a question of 5 to 13 words (median 10), at most 71 characters as written, no em or en dash, one "Riyadh" that is the place of an attack and not a government. Generated asks keep the template's placeholders, filled as titles are, so no draw changes.
- Text only on the engine side: `ask` is optional on the pending decision and the meeting and falls back to the title, so old saves load and show.
- Whole sentences (no ellipsis anywhere in the month), Background with the full situation, who is who and the terms (Ruth), goals named on helps and hurts (Priya), countries by name (Salma), plain labels.
- The result card led by the player's own move, with the status word from `lib/outcome.ts` and one figure per fact.
- **Recent history**: dated events as optional data in their own files, a loader of about 20 lines that schedules them as a flashpoint's scripted crises are scheduled, with no draw; facts with two sources; a workflow with a cut-off, two sources, a sensitivity review, a balance run and a guard.
- The facts check: 15 flags, each one a finding for B1 or the next history update.

**Must change before Build.**

1. **"A free answer shows nothing."** C3 says each action shows its cost on itself; Tomas and Elif show "Free"; Olivia and Ruth read "the little coin with 1 or Free" at once. Decision 4.7.
2. **The Skip card goes.** Elif's [A-2] and ui-references pattern 1 ("Skip is a named default, not a card among answers") hold. Decision 4.3.
3. **The month on the picture and the month 1 intro go.** The month is on the state line; the strip names the steps; month 1 has two steps, not "Three things this month" (Tomas 2.1).
4. **"handled by your ministers"** hits the meetings term's banned `/\bhandled\b/i`. Decision 4.5.
5. **Owed to B1's first two commits**, asked of her by the others and not in the document: the four defaults' new descriptions (Tomas 3 and 10.3), the capital definition with the earning line (Tomas 5.4), the name of the score part that is not approval (Elif 6.1, row 14), and the call pools (item 3 of 2.1).
6. **Replay of dated events.** The rules version is too coarse: events are added inside a version. Decision 4.9.
7. **The filled length.** The data check fills each placeholder with the longest name it can take (a country, a leader) and holds the filled ask to 90 characters: a leader's name adds up to 15.
8. **The flagged facts are fixed in Build, each with a guard, before Use** (the advocate's second change: Salma trusts nothing after the first wrong fact, Ruth stopped at "troops on your soil", Marcus at the first 2020s card in 1990), **with one writer per file.** A fifth package, B5, owned by the content consultant, holds the facts that live in data: the 112 scripted asks copied into `data/flashpoints/*.json` with their fact fixes (Caracas, Bab al-Mandab's month 1 and the Red Sea briefing line, the Berlin talks' date, the rial), the 1960 and 1990 debt ratios in `data/scenarios/1960.json` and `1990.json`, and the dated events in `data/events/`. The facts that live in engine code stay with B1, from Hana's text: the generated crises (refugees named by the state at war, Rafah under "West Bank", the drone from a landlocked rival), the calls ("our parliament" from a monarch, "your sanctions" from a leader never sanctioned, the Terms answers), and the 1990 list's era rules (`gaza_crossings`, the stabilization force, `westbank_raid`, `pa_gaza_role`, `trade_offer`'s camp rule, `deal_strings`' base, `shock_pandemic`'s lockdown). Architecture 11.3 lists the files each must not share.

**The build must prove.**

- The ask data checks (her rules 1 and 8, the filled length, the glossary test, the repo style test, which checks em dashes only: an ask never copies an en dash from flashpoint text): B5's over the scripted asks in the data, B1's over the asks in code.
- The events data check (two sources, a date inside the world's window, seats that are states in that era, an ask that keeps the rules); determinism unchanged; the harness on the receiving seats (12 games, 36 near a band edge); the benchmarks after the events.
- One guard per fixed fact: the data facts in B5's own spec beside `tests/regressions/flashpoint-facts.spec.ts` (the facts as they stand at each situation's month, every era country with its own debt ratio), the code facts in B1's era and content specs (in a 1990 world none of the listed templates fires or says a post-1990 thing; no call claims troops on the player's soil unless the war's front is on it; no "parliament" from a state without one). A harness run at 12 games on the 1990 Term seats of Dan and Marcus after the debt ratios change.

### 2.4 Balance: what B1 confirms at 36 games

Tomas measured at 12 games per seat and policy; his baseline matched iteration 4's 36-game figures within a point, so the direction is sound. The margins are not.

| Measure | Band | The design at 12 games | Margin | B1 at 36 games |
|---|---|---|---|---|
| smart, flashpoints pooled | 70 to 95 | 76.2 | 6.2 | confirm, and no seat under 65 |
| guided, pooled | at most 90 | 87.8 | **2.2** | confirm |
| guided, months at the capital cap | at most 45% | 42% | **3** | confirm |
| callpush | at most 90 | 88.1 | **1.9** | confirm |
| callhold | at least 65 | 72.2 | 7.2 | confirm |
| staff (Choose all recommended) | at most 30, at least none | 4.8 | wide | confirm under the new meaning (2.1 item 6) |
| none (the passive month) | at most 20 on every seat | 0.0 | wide | confirm under the new meaning (decision 4.2) |
| smart, the bands spec's seats, lowest seat | no seat under 65 | 93.8, 83 | 18 | confirm |
| tension, median of the Term seats' medians | 45 to 70 | 45 | **0** | confirm; a fall below 45 holds B1's merge until Tomas answers it |
| random | 15 to 45, exempt | 11.4 (5.3 on the bands seats) | exempt, a known gap | report the wider gap in the Verify report |

What the probe did not have, and the 36-game run must: the asks' own answers (Take my side moves two relations, Trade moves growth), the held third crisis (S4 puts decisions back and changes what the director raises next), the screen's meaning of `none` and `staff`, the goal tested on the rounded figure, and the electoral Term paying its bonus goals (his Term figures came from the run where every goal pays). So the run is on the built rules with every rule on, on all 21 flashpoint seats and the bands spec's seats, and by name on the seats that moved 20 points or more (his 7.2, point 5). If guided or callpush pass 90 or the cap share passes 45%, the lever is Tomas's own (a goal pays only when still met a month later), changed in `costs.ts` and run again; a band never moves to fit.

### 2.5 The invariants the documents do not name

| Invariant | What the designs ask of it | Held by |
|---|---|---|
| **Guards and visual baselines** | The month's markup is rebuilt: `YourMove.tsx` alone triggers 23 findings and 15 guard scripts | The selector contract per package (architecture 11.3), each guard rewritten in the package that changes its markup and still checking its finding. The Windows baselines regenerated once after the last merge, every picture looked at; new baselines: 720x450 desk month 1 and a call month, the mission move at 1920, the debrief at 3440, the chart month at 390. The chart renders its final frame under the visual test's settings (no pulse, the camera at rest) and the live feed is masked like today's scenes. The Linux set is named as stale. |
| **The gate's run time** | New specs, one audit size, three checks, two reading guards, a same-figure guard, about six baselines | 19 minutes 55 of 25 today. Estimate: about +0.5 minute in the test step (B1's and B5's specs), +1 in the audit (one size, three checks, the open Background and "How much?" states at four sizes), +0.5 for the reading guards inside RS-008-1's page visits, +0.5 for the same-figure guard, +0.75 for the baselines: **about 23 minutes 15**, the closest to the ceiling the gate has been. Every new browser check rides an existing guard's page visit; a new script reports its measured time in its package report. Read on the integration verify; over 25 minutes the next Plan plans the fix. |
| **The bundle** | A chart, places, new scene art | The main chunk is about 750 kB of the 1,100 kB warning. The chart and its places are a lazy chunk; `world.geojson` stays a fetched public file, as `worldGeo.loadWorld` fetches it today, never imported; new art (the naval escort, the back channel, a scene for the assassination if the art director adds one) loads by kind on first use. The main chunk grows by at most 50 kB; the bundle-split guard names the new lazy surfaces. |
| **Phone performance** | The chart is the phone's lead (Olivia's "something happened because of me") | The chart draws only the countries in its frame, simplified to that scale, projected once per flashpoint and cached. At a 4x CPU slowdown on 390x844 the first answer has the focus within 1 second of the month payload, and the camera flight shows no task longer than 200 ms. One loop on screen (decision 4.4). |
| **Foreign truth stays on the server** | Marks and chips before Execute | Marks come from the answer's own data (its actions and relations keys); chips before Execute are the answer's forecast sizes, labelled as forecasts; nothing shows another country's intent (no engine output for it, my 5.3). After Execute the chips read the report (`yourView`, `wars`), which the player is allowed to see. |

## 3. Must change before Build, in one list

| # | What | Decided in | Who changes it | When |
|---|---|---|---|---|
| 1 | The default ("If you leave it") and the recommended answer ("Recommended by {role}") kept apart; no Skip card; no "Staff pick" | 4.3 | Elif's spec, the prototype, B2 | before B2 |
| 2 | The screen sends each card's default with Execute; "Wait a month" kept in Background; `none` sends the defaults | 4.2 | Tomas's D1 sentence, B1 (policies), B2 | B1 commit 8 |
| 3 | `Math.round` everywhere; the goal tests the figure shown | 4.1 | Tomas's R2, B1 (`objectives.ts`), B4 (the formatter) | B1 commit 4, B4 first commit |
| 4 | The six asks' answers with their effects, and the call pools | 2.1 item 3 | Tomas, Hana | before B1 commit 5 |
| 5 | Glossary words: "Free"; no "handled", "Let your staff handle it" or "Staff pick"; "Background"; countries by name in asks | 4.5, 4.7 | Hana, Tomas, Elif | B1 commit 1 |
| 6 | The chart as the lead in the layout budgets; 25 words with the title; key caps where a keyboard is in use | 4.4 | Elif's spec, the prototype, B2, B3 | before B2 |
| 7 | The harness policies mean what the screen does | 2.1 item 6 | B1 | before the 36-game run |
| 8 | `origin.events` for dated events | 4.9 | B1 | B1 commit 9 |
| 9 | Hana's owed words: the four defaults, the capital definition, the score part's name | 2.3 item 5 | Hana | B1 commits 1 and 2 |
| 10 | The Terms answers true of any war | 2.1 item 7 | Tomas, Hana | before B1 commit 5 |
| 11 | Every motion at or under 300 ms, B's camera flight included | 4.21 | the prototype, B2 | before B2 |
| 12 | The flagged facts fixed with a guard each before Use: data facts in B5, code facts in B1 | 2.3 item 8 | Hana (B5), B1 | before the customers' version is tagged |
| 13 | The three audit checks built and run on B's decision scenes (Background and "How much?" open) and the result, at 720x450, 1024x768, 390x844 and 1440x900; Background's place at 1024 and 1440 | 4.4, 2.2 | B3 (checks and config), B2 (the states) | before the design review of Build |

## 4. The open questions, one answer each

Chosen by the evidence and the owner's words of D-124 ("simpler exposed actions, clear and visually appealing", "starting from defaults", "capital, the cost of actions and how to gain capital made clear").

| # | Asked by, of | Question | Answer | Evidence |
|---|---|---|---|---|
| 4.1 | Elif of Tomas (her Q4); Amara of Elif; Tomas's R2 against Elif's section 6 | One decimal or whole numbers; round down or to the nearest; may the goal test the figure shown? | **One rule for every figure the player sees: whole numbers by `Math.round` on every 0 to 100 and minus 100 to 100 figure (levels, relations, estimates, the front), and every numeric goal tests the rounded figure** (one line in each of STAT_MIN, RELATION_MIN, WAR_RESULT and SCORE_PAR in `objectives.ts`, B1). One decimal only for the verdict's gap ("So close: 55.2 of 56", another fact) and for growth, a rate that whole numbers would show as 0. A real minus sign. Before Execute a chip shows the answer's forecast ("about +8"); after Execute it shows only what happened ("-100 → -91"), and the forecast moves to the details list beside it, so one fact never carries two figures on the chart. Rounding down is dropped: it would leave about twenty `Math.round` sites in the engine's prose disagreeing with the band. | Every numeric goal is an "at least" test with a whole need, so a goal is met exactly when the shown figure reaches it, as Tomas wanted; `objectives.ts` is fingerprinted and B1 regenerates the benchmarks anyway; Sam ("decimals next to whole numbers look like raw engine output"), Olivia ("hide the decimals"), Maya's 49.96 |
| 4.2 | Elif of Tomas (her Q1, second half) | Does "leave it open" stay a choice different from the default? | **Not on the scene.** Next keeps the default, and Execute sends it as that card's answer this month (D2 already makes the default free, chosen or left). Waiting a month, which the engine allows today, stays a choice: one control, "Wait a month", inside Background in a crisis's first month, not in the first view. The harness's `none` sends every default, so D3 measures the passive month the screen offers. | The engine's deadline rule (2.1, item 1); a crisis coming back unannounced reads as the repetition C2 removes; the architecture guideline: never remove a capability without the owner, make it optional |
| 4.3 | Elif of Tomas (her Q1, first half); Hana's Skip card; Amara of Tomas (the defaults) | Is the default marked on one of the answers, with no Skip card? Which answer is the default? | **Yes, no Skip card. The default is the crisis's `defaultOptionId` (the meeting's deputy), marked "If you leave it" on its own card; the recommended answer keeps "Recommended by {role}"; one card may carry both.** The mission move's default is no order: the line "If you leave it: no order this month" under its cards. The one tap of K-17 stays "Choose all recommended (n)". The mock's "If you leave it: the cabinet's pick" names two answers as one and changes. | The glossary bans "staff pick"; `cabinetPick` and `defaultOptionId` differ; `leaveText` and RS-008-1 already use "If you leave it"; ui-references pattern 1 |
| 4.4 | Amara of Elif (the phone, 720x450, 3440); Elif's R-1 and R-3 | Where does the map-first look put the lead, and how do the budgets hold? | **The chart takes the picture slot at every size.** Phone: the chart band of 186 px, giving way to 112 px and then a text header, as her steps say; all three answers in the first view. 720x450: the chart is the left column (240 px), Execute is the strip's last step in the page flow, not a pinned bar, one pinned line only. 3440: the chart takes the extra width (it is content, not an empty side); the panel keeps its reading width and opens Background and the goals as a second docked column; the overlays go into columns. **1024 to 1440** (Ruth's tablet, Priya's and Olivia's laptops, which her table left open): Background opens over the chart's free area, on the side away from the panel, never inside the panel and never pushing an answer out of view; Close returns the focus to its button. The live feed scene is a still inset on the phone and loops from 701 wide; the event pin pulses three times and stops. The kicker and the title are the lead's caption. **Text before the first answer: at most 25 words** (kicker at most 4, title at most 6, ask at most 14, "Background" 1), and at most 2 lines of ask from 720 wide (3 on a phone, inside her 100 px reserve). | D-127; Olivia's game moment was the map reacting, and her lost Execute; Victor's first change (pin one line); Dan's strip in an empty field; one loop on a phone (my 5.2); the praised titles |
| 4.5 | Elif of Tomas (her Q5); Amara of Tomas (staff picks when capital is short); the stack's words in three documents | Does the stack cost capital, and what do the staff do when the bank is short? What is it called? | **Left alone, the stack costs nothing** (deputies are free, staff orders do not run). Its one tap, "Choose all recommended (n)", costs what its picks cost, shown on the button before the press. The player's own choices are paid first; the staff pay in order after them, and where the bank is short they take the free answer and the stack says so in a sentence ("Short of capital: your ministers take the free answer on the UAE visit"); a staff pick that hurts a goal says so on the stack. **Words**: Hana's, inside the terms: no "handled", no "deputy", the `approveAll` term unchanged (for example "Your ministers take 4 more · Free"). | Ruth (capital quietly taken from a staff order), Sam ("free" appeared with no word of what was lost; a staff order hurt a goal unasked); the glossary's meetings and approveAll terms; D-73 |
| 4.6 | Elif of Tomas (her Q1, [A-1]) | At most three scenes? | **Yes**: the big crisis, the mission move, at most one more card that is new; month 1 is the opening crisis and "Your first move", with Execute after the first step. | S1; Olivia's month 1 |
| 4.7 | Hana's cost rule, against Elif and Tomas | Does a free answer show "Free" or nothing? | **"Free"**, in words, in the same seal as a cost; the default always reads "Free". | C3; Olivia and Ruth in the concept test |
| 4.8 | Elif of Tomas (her Q3); Amara of Tomas | Is there a new way to earn capital, and where does it show? | **Yes: +1 the first month each primary goal is met** (bonus goals where the mission has none), with next month's income, under the cap of 6. No card earns it: each goal that still pays wears "+1 ◆" on the mission line and sheet, the capital panel has the row "Meet a goal: +1 (n goals still pay)", and the mocks' PLACEHOLDER goes. An answer whose effects give capital keeps its "+◆ n" seal. | Tomas 5.2 and 7.2; all three customers scored "how to get more" 6 or 7 at most because of the placeholder |
| 4.9 | Hana of the architect (her 6.3) | How does a branch keep the dated events its game started with? | **`origin.events`**, the ids scheduled when the game started (optional; missing means none), and `newGame` given that list on replay schedules exactly those. Kept apart from the rules version, since events are added within a version. | `replayTo` rebuilds through `loader.newGame`, so an event added later would enter a replayed branch |
| 4.10 | Amara of Tomas | Which card is the one more card? | **Tomas's order (his 2.1)**: a second crisis, an emergency meeting, a leader's call (a caller the goals name first), a staff meeting on a pressing topic, an interview or a state visit. Tehran's call in the mock fits. | S1 |
| 4.11 | Amara of Tomas | When taking a call fills the calendar, which meeting goes to a minister? | **The player chooses**: the calendar line says "3 of 3" before the press and offers "Let a minister take one" as a button per meeting; with no choice, the engine's agenda order, as today. | W-6 (Dan respects the rule), Maya's grey answer, Elif's calendar line |
| 4.12 | Elif of Tomas (her Q2) | The mission move as three proposed orders, All orders one tap away? | **Yes**: up to three order cards from the engine's move call, each the shared `OrderCard` with its cost and chance, the default line under them, All orders one tap away. | Tomas 2.1; one component per concept |
| 4.13 | Elif of Tomas (her Q6) | No advance by itself, one press per scene? | **Agreed.** A choice stamps the card and moves the focus to Next; the scene changes only on Next. | Ruth's never-change list, W-10; the mock's "nothing advances by itself" |
| 4.14 | Elif of Hana | The budget her words fill | **Hana's lengths fit, tightened by 4.4**: kicker 2 to 4 words (kind and country: "Crisis · Iran", "Phone call · France"; the place is the chart's pin), title as authored (at most 6), ask 5 to 14 words and at most 90 characters filled, answer label at most 6, Background in whole sentences, paragraphs of at most three. The button is "Background". The score part's name is owed for B1's first commit. | words.md section 2; layout.md R-3 |
| 4.15 | Hana of Tomas | Two meeting lines ask for what their answers do not offer | **Under S3 calls are built per ask, with that ask's own answers**, so the mismatch goes: the "on paper" line fits no ask and is retired (a leader with no ask does not call); the trade line becomes the Trade ask. | S3 |
| 4.16 | Elif of the architect | Is D-87's zoom built in this iteration? | **No.** 2560 and 3840 keep today's arrangements with the root sized by the short side, which already meet the used-width rule; the scaled comparison waits for D-87's package. | Not in the goals as set; no customer at those sizes |
| 4.17 | Tomas of the architect (his 10.4) | Does the held crisis live beside `turn.ts`; does `crises.ts` join the fingerprint? | **Yes to both**: `src/core/desk.ts`, called once at the end of the month, with the director putting held items back first; the fingerprint adds `crises.ts`, `desk.ts`, `meetings.ts`, `advisors.ts` and `data/events/`. | The architecture guideline's size and shape rule; 2.1 |
| 4.18 | Tomas of Elif (his 10.1) | Does a 90-character ask fit two lines at 390? | **Three lines at most on a phone**, inside her 100 px reserve, and two from 720 wide at about 19 px type; 90 characters stays the rule. | Her 4.2 and 4.3 budgets |
| 4.19 | Tomas of Amara (his 10.2); Amara's notes | A scene of its own for the assassination and the coup; scenes for the escort and the back channel | **The art director's call**; until then the covert scene is the allowed one. A naval escort scene is needed (Sam: "tanks in a desert" for a naval escort), and the back channel gets its scene through `kinds.ts`, not through the flashpoint data. All in B2, loaded by kind. | Sam; Tomas 6.1 table |
| 4.20 | Elif's [A-4] against the mock's opening | Does the month open on a screen of its own? | **No.** The month opens on its first scene; the camera flies to the subject as it arrives (once per load, any key skips it, 4.21); the opening event's text moves into the crisis's Background. Month 1 keeps the briefing and Take office (K-18). | Olivia skipped the opening paragraph; Ruth wants the background, one tap away |
| 4.21 | Elif's R-8 against B's 420 ms camera flight; the advocate | One motion budget for the map-first look? | **Every motion at or under 300 ms**, the camera flight included (280 ms, `DUR.move`, not `DUR.travel`): one lead per step with a 40 ms wave after it, transform and opacity only, any press or key finishes it, reduced motion gives fades. The seal flight stays at 280 ms; the end-of-month sequence stays skippable from its first frame. | Maya's quit point is a slow month; forecast point 5; the layout's R-8 |
| 4.22 | The panel (Sam, Leo) via the lead | Sound on a pick and on Execute? | **Yes, in B2, with the existing synth** (`lib/sound.ts` already has stamp, spend, refuse and execute): stamp on a pick, spend when the pick costs capital, refuse on an answer the bank cannot pay, execute on Execute. No file, no package; the sound setting is honoured. About a quarter of an hour. | ui-references pattern 4 (a sound on about five moments); Leo's third change |

## 5. For the owner

- **The cadence of the history update** (D-119: "the owner confirms the cadence"). Hana proposes one update per iteration, at most three events. Until he answers, the three events ship as D-120 kept the first history update in this iteration, and the workflow is written as proposed.
- Nothing else needs him: no package or outside code, no new face, no image made by a model, no band moved, and no capability removed (waiting a month is kept, inside Background).

## 6. The layout guideline

As its keeper for this change, I applied Elif's section 8.1 to the game's `docs/guidelines/layout.md`: the scaling rule for screens of another shape, the short screen among the screen-size pass, the used width on every overlay, the answers in the first view, the short screen's one pinned line, the keyboard and focus section, and the short screen in the audit. One amendment, from the concept test after she wrote: "every shortcut is shown on the control it presses" becomes "where a keyboard is in use (a fine pointer, or after a key press), never on a touch screen" (Ruth). The change log names both.

## 7. For part 2: what the agreed prototype must show

When the lead sends the art director's revision, I check its notes view and these, from the three customers and this review:

- Every mark comes from data: the answer's actions and relations keys, ends on a place or a capital; never a line from an inset (Sam's line from the US box across Iran): a country off the chart enters from the edge at its bearing.
- Chips and labels placed without overlap, the rest as a counted "+n" (Ruth: "Israel's view -6" over "Iran's view +8", "Tanker hit" over Abu Dhabi); whole labels on the strip ("Court United Ar.." breaks R-4); the capital tally never clipped (Sam, Ruth).
- Execute in the first view at 1024x768 (Ruth found it below the panel); "How much?" opens without hiding or blocking its answer and never under a bar (Olivia, Sam); the right panel without dead space at 1920 (Sam).
- The default and the recommended answer kept apart (4.3); "Free" on free answers; whole numbers (4.1); each country's view once on the result (Sam's "74 -> 77" and "75 -> 75.5").
- The result in the B look (Sam: the beige room borrowed from A), one big line first and figures with their labels (Olivia felt "told off by a spreadsheet"), who and the status kept apart (Sam: DONE, YOU, STAFF, MINISTER).
- The earning rule in place of the placeholder (4.8), and the stack's sentence when capital is short or a staff pick hurts a goal (4.5).
- A naval scene for the escort (4.19); a leader always with the country (Olivia, Ruth: "Andy Burnham" with no country); keys hidden on touch (section 6).
- Every motion at or under 300 ms, the camera flight included (4.21); Background's place at 1024 and 1440 (4.4).

## 8. Part 2: the agreed prototype

Base: `dev` at b9aeed8, the art director's revision: `design/direction-b/` (`index.html`, `assets/month.js` with the fixture rebuilt from 36 real `/turn` results, `design-system/`) and `design/directions.md`. How I checked: I served the folder with a small static server of my own and ran the game's layout audit kit with the game's own rules (its regions mapped to the prototype's markup, plus the result's sentence and Next, and the occlusion rule at every size) on the six states (`#crisis`, `#crisis+bg`, `#crisis+how`, `#move`, `#call`, `#result`) at 390x844, 720x450, 1024x768, 1440x900, 1920x1080 and 3440x1440. A browser script measured, on the same 36 views: every chart label and chip against every other, labels under a panel or off the chart, Execute in the view, the end of every animation (on load, on a pick, on Next and on Execute), the key caps under touch emulation, where the focus lands after a pick, the text contrast at 1440x900 and the empty height in the order slip. I read the code for the marks, the chips, the formatter, the motion constants and the stack.

### 8.1 Verdict

**Pass: this is the design to build.** It meets the section 7 checklist at 1440 and wider and in the phone's decision, and each gap below is a build rule with an owner and a check, small enough not to send the prototype back. Her four claims hold: the layout audit with the game's rules finds no violation on the decision states at any of the six sizes; no animation that answers a press ends later than 300 ms (on load the latest is the 200 ms fade after 100 ms; a pick, Next and Execute end by 280; the camera flies in 280); no "staff pick", "handled", "deputy", "Skip", "PLACEHOLDER" or en or em dash on any state; whole numbers by `Math.round`, with one decimal only on the growth rate, as 4.1 allows.

### 8.2 The section 7 checklist on the prototype

| Item | What the prototype does | Verdict |
|---|---|---|
| Marks from data, ending on a place or a capital, no line from an inset | Drawn from each answer's actions and relations keys; the court line enters at the western edge and ends on Abu Dhabi, the strike on Bandar Abbas. At 1440x900 the secure line from Tehran runs under the inset and its number badge is hidden there | Build rule B2-a |
| No overlap, the rest counted, whole step labels, the tally | At 1440 and wider no chip or mark overlaps another (a graticule label touches "Escorted convoys"). At 1024x768 the result's "Iran's view" chip sits on "The Gulf" and "World tension 78 → 72" goes under the sheet; at 720x450 that chip is cut off; on the phone 3 overlaps on the crisis and 7 on the result ("Tanker hit" over two chips, the plate over IRAN). No counted "+n" exists. The step labels are whole at every size; the capital tally is never clipped | B2-b |
| Execute at 1024x768, "How much?", dead space at 1920 | Execute in the view on every decision state at every size. "How much?" never covers an answer or sits under a bar, but at 1024x768 it is 335 px wide in a free chart area of 303 px and covers the left of the slip's ledger and of "Choose all recommended". The slip has 325 px of empty height at 1920x1080, 545 at 3440x1440 | B2-c, B3-c |
| Default and recommended apart, "Free", whole numbers, each view once | Yes at every size but 720x450, where "Recommended by" is hidden, so a keyboard player there sees only the default. The chart's chips before Execute drop "about" ("Iran's view −10") while the inset and the cards say "about". Each country's view once in "All the figures" | B3-a, B2-g |
| The result | In the B look: "You answered Iran quietly, through Oman." first, the status with its cost, one big labelled figure, the leader with the country, You and Minister apart. At 720x450 the scene and the DONE stamp are gone (K-1); at 720x450 and on the phone "Read the paper" is below the fold (K-2), though directions.md's own risk puts it in the bar | B4-b |
| Earning rule, the stack's sentences | "Meet a goal: +1 (2 goals still pay)", the ledger, "+1 ◆" on the goals that still pay. The short-capital sentence is there; no sentence when a minister's free answer hurts a goal (the code has no branch for it). At 720x450 the stack's line is hidden altogether | B2-d, B3-a |
| Naval scene, leader with country, keys on touch | Her escort sketch, marked as a scene to build (B2 as planned); every leader I read carries the country; under touch emulation at 1024x768 and 1440x900 no key cap shows, with a fine pointer they do | Holds |
| Motion, Background's place | As in 8.1. The scene art's ambient loops and the pin's pulse are loops, not answers to a press, and stop under reduced motion; B2 keeps the pin to three pulses as planned. Background fills the free chart area between the sheet and the slip at 1024x768 (282 px), sits away from the sheet at 1440 and 1920, has its own column at 3440, covers the chart column at 720x450 and is a sheet on the phone | Holds |

Found beyond the checklist:

- **Focus is lost at 720x450**: after a pick the focus falls to the page, because the Next it moves to is hidden at that size; at 1440 and on the phone it moves to Next, and on the last card to the plan's heading (Review on the phone), as specified. B3-b.
- **The plan is hidden at 720x450** (`display: none`): no view of the month's picks or the ledger before Execute, where layout 4.3 puts the plan below the sheet, reached by Tab or scroll. B3-a.
- **No way to "All orders" from the mission move**, which the game has today (`AgendaList.tsx`, `Detail.tsx`). B2-e.
- **Contrast**: white on the step badge's blue reads 3.8:1 (her finding) and on the stack's grey "+" badge 4.1:1. B2-f.
- **Two names for the move's default**: the slip says "Hold this month", the card "If you leave it: no order this month". B3-d.
- `directions.md` keeps round 1 lines in its Risks that the revision replaced (the camera at 420 ms, "−91.2", focus moving to Execute). The revised section and this review rule; nothing is asked of her.

### 8.3 What Build must follow

**B2**

- a. A line to a country off the chart leaves at the chart's edge below the inset, and its number badge stays in view. The `marks.ts` unit test adds: no segment and no badge inside the inset's box.
- b. One placement pass (`chips.ts`) for every label on the chart, in this order: places and marks, chips, sea and country names, the graticule last. A name that cannot be placed without overlap is dropped; a chip that cannot is folded into a counted "+n" chip that opens "All the figures"; nothing under a panel or outside the chart's free area. A unit test places the fixture's decision and result chips at 390x844, 720x450 and 1024x768 and asserts that no two boxes intersect and none leaves the free area. B4's result chips go through the same pass.
- c. "How much?" takes at most the width of the free chart area (303 px at 1024x768), its rows wrapping, and never covers the slip; a UI test asserts its box ends left of the slip at 1024x768, and B3's audit runs with it open.
- d. The stack's sentence when a minister's free answer hurts a goal (4.5), words by the content consultant; a UI test with a fixture where it does.
- e. "All orders" one tap from the mission move, under its cards, as today; the cost parity test already covers the same order there.
- f. `design-system/tokens.json` becomes `styles/v5.css` (B2-1), with the step badge's blue and the stack's grey darkened until white text reads at least 4.5:1; a unit test computes the contrast of every token pair used for text.
- g. Forecast chips say "about" on the chart as on the cards, through B4's formatter; after Execute a chip says only what happened.

**B3**

- a. At 720x450 the stack's counted line stays in the strip (short form "+3 · Free"), "Recommended by {role}" stays on its card (one line), and the plan sits below the sheet in the page flow, reached by Tab or scroll (layout 4.3); the audit's `collapsed-not-hidden` covers the list and plan regions at 720x450.
- b. After a pick the focus moves to the visible Next at every size, on the last card to the plan's heading (Review on the phone); the `focus-path` check runs at 720x450, where the prototype fails it.
- c. From 1920 wide the slip's empty height carries the mission's goals with now and need (K-10); looked at in the integrated design review at 1920x1080 and 3440x1440.
- d. The slip names the move's default "No order this month", the card's words.

**B4**

- a. One formatter: a forecast is "about n", a change under one half reads "a little up" or "a little down" (never "about 0" or "+0"), one decimal only on the growth rate, and after Execute only before and after.
- b. At 720x450 the result keeps its scene as a thumbnail with the DONE stamp (K-1); at 720x450 and on the phone "Read the paper" sits in the pinned bar beside Next month (K-2); the audit's result root at both sizes.
- c. The result leads with the player's "You ..." line (8.4 c), falling back to "You chose: {label}." where a line is missing (and then the kicker goes).

**B1 and B5**: 8.4 c and 8.5.

### 8.4 Her open questions, one answer each

- **a. Two or three orders on the mission move?** Show what the engine proposes, one to three, never padded. `MOVE_CARDS` (3) is a ceiling: the engine leaves out orders off the mission or under 35% odds. A padded card would put an order the staff judged weak beside the proposals as if proposed, and the screen would no longer mean what the harness plays (the `guided` and `staff` policies read the same proposals). With no proposal the step is not shown. Any other order is one tap away in "All orders" (B2-e). If the game designer wants always three, that is an engine change to the proposals, for a later Plan, not a screen rule.
- **b. The call as the third card in month 1?** A note on the prototype. The build follows the month rules and 4.6: month 1 is the opening crisis and "Your first move", Execute after the first answer, the calendar to the ministers, no third card and no stack; the third card is staged from month 2 as the prototype shows it. B2's month spec asserts both: month 1 has two steps, a call month three.
- **c. The ministers' answers and the "You ..." lines**: the content consultant's words in Build, each landed by the package that owns its file.
  - The ministers' answers by kind of meeting ("your foreign ministry takes the call", "your Defence Minister runs it", "your foreign minister hosts") replace "Let them handle it" in `meetings.ts` and "handled by your staff" in `turn.ts`: B1, commit 2; the glossary test is the guard.
  - The "You ..." lines: one line in the past tense per answer, kept beside the answer's label where it lives today: the scripted crisis answers in `data/flashpoints/*.json` (B5, an optional field that B1-1 adds to the schema and to both type files), the call answers and the orders in code (B1, commit 2, one line per call answer and per order type). B4 renders it (B4-c). B5's data check: every answer of the 2026 scenario's flashpoints has its line, starting "You" or "Your", at most 12 words, no dash, the glossary. Flashpoint text is outside the benchmark fingerprint (only `turns` and the objectives are hashed), so the lines move no benchmark.
  - "Reply via Muscat" becomes "Reply through Oman" in `hormuz-convoy.json` and `bab-al-mandab-burning.json` (B5, the label only; the tests that quote it use it as a free string).
- **d. The white numbers on the blue step badges (3.8:1)?** Yes, the build darkens the blue to at least 4.5:1, and the stack's grey with it (B2-f).

### 8.5 Her four new findings

| Finding | Owner and fix | Guard |
|---|---|---|
| The war call's "Demand a full withdrawal" is written for a land war (S2) | B1, commit 10, `meetings.ts`: terms true of any war ("Demand they stop first: no talks until the attacks stop"), words by the content consultant | The call spec: a call in a war with no ground front names no troops, soil or withdrawal |
| The paper says the United States gains the upper hand in the air war in a month the player kept the pause (S2) | B1, commit 10, `src/core/newspaper.ts`, now in B1's files: the line comes from one verb list, so architecture 11.3's condition resolves to "fixed here". In a month the player's country ordered no strike, the air line takes the stall verbs, from the same draw so the stream is unchanged | A headline spec on that month; determinism |
| The engine's free meeting answers read "Let them handle it" and "handled by your staff" (S3) | B1, commit 2 (8.4 c) | The glossary test |
| An answer's own figure on the result differs from the month's end figure on the map (S3) | B4: the result and the chart show the month's end figure; the answer's own size only as "about", before Execute | B4's same-figure guard, extended to the result's chips |

### 8.6 What moved in the split

Architecture section 11.3 holds, with these additions (section 11.7 points here):

- **B1**: `src/core/newspaper.ts` joins its files; commit 2 gains the ministers' answers and the call and order lines; commit 10 the war call's terms and the air line; B1-1 adds the line field. About 9.5 hours (was 9).
- **B2**: 8.3 B2-a to g; the tokens' source is `design/direction-b/design-system/tokens.json`. About 10.5 (was 10).
- **B3**: 8.3 B3-a to d. About 8 (was 7.5).
- **B4**: 8.3 B4-a to c. About 6.5 (was 6).
- **B5**: the "You ..." lines of the scripted answers and the Oman label. About 7 (was 6).
- Integration about 2. In all about 43.5 hours (was 40.5), low confidence; the merge order is unchanged.

### 8.7 Notes, not Build rules

- The Notes view, the state addresses and the fixture are review tools, not product.
- On the phone "How much?" opens inline and pushes the next answers 257 px below the fold: the player opened it, and it closes on the next pick.
- Background scrolls inside its panel at 1024x768 (about 1,170 px of text): a signalled reading region, as layout section 7 allows.
- "TGT LOCK" inside the strike scene's existing art reads 1.2:1: decoration inside a picture, not text to read.
