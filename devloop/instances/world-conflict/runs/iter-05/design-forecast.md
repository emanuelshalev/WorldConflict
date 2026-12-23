# Iteration 5 forecast, part 2 (Design): the design as specified, from the customers' side

Kofi, Customer Advocate, Dec 23, work package P5-8. Part 1 is `advocate-forecast.md` (Plan, on the candidate goals); the method puts part 2 in the same file, and the lead asked for its own file so part 1 stays as committed. **Written before Build and never edited afterwards**; the Triage review scores both parts against the round.

**What is forecast.** The design on `dev` at 7fb3475 plus the concept test (`concept/`, this branch):
- the month's rules (`design/month-rules.md`, the game designer): at most three cards a month (the big crisis, your mission move, at most one more card that is new), the rest in one stack the staff handle; a calendar that generates a meeting only with a reason; calls that ask for something of their own, no sentence twice in a game; free defaults; capital earned +1 the first month each primary goal is met; the player's boldest order leads the result; one figure for one fact;
- the layout (`design/layout.md`, the UX designer): one scene, one decision, the ask first, at most three short lines before the answers; Background one visible tap away in the same place on every scene; the answers in the first view at every size; the short screen 720x450 with its own rule and the keyboard; capital in the band with a cost seal on every action; one formatter;
- the words (`design/words.md`, `design/ask-lines.json`, the content consultant): an ask line on every decision, no sayings, no cut sentences, the goals named on each answer, a facts check, three recent events;
- direction B, the map-first look the three concept customers chose (decision D-127), **with the fixes the lead sent the art director**: one plain outcome line first on the result; the desk look's stamp, paper and goal cards in B's panel; the earning rule in place of the placeholder; no capital spent by the staff without a sentence; names and terms explained; readable at tablet and phone.

I forecast the fixes as landing as described. I have not seen the revised mockup.

**Weight of this forecast: low.** No forecast has been scored yet (`customer-record/forecast-accuracy.md` has no row). Synthetic customers lean positive (RS-001).

**How the figures are made.**
- Sam, Olivia and Ruth played the mockups: I start from their score for B, take half a point off for the gap between a mockup of month 1 and the game of twelve months, and add half a point back where the lead's fixes answer the first thing that customer asked to change in B. Where a customer's history or a named gap argues against that, the row says so.
- The other nine: their own stated figure for the changes the design delivers (baseline notes, `baseline/<name>/notes.md`), the gain halved, as in part 1. A customer with no stated figure is marked "guess" in the evidence.

## 1. In short

- **Expected weighted recommend: 6.7 for the twelve (range 5.7 to 7.8); 6.8 for the nine of earlier rounds (5.8 to 7.9).** The baseline on main is 5.56 (5.61 for the nine). The target 7 is in reach, not expected.
- **With the three changes of section 8: about 7.0** (7.1 for the nine).
- The concept-tested three gave B a weighted 7.0 on the mockup; I forecast 6.7 for them in the game.
- Part 1 expected 6.6 as written and 7.2 with its three changes. The design adopted all three, yet this part says 6.7. Why: the concept test put Olivia at 6, below part 1's 7; Leo's first change (a war that does not end the game) and the sound he asked for are not in the design; part 1 used Maya's and Ruth's stated figures nearly whole where this part halves them; and named gaps hold Ruth, Salma and Victor half a point lower (sections 5 and 7). Marcus moves up half a point: "no text should repeat in a campaign" is now a guarantee.
- Largest gains: Maya, Ruth and Sam (+1.5 each), Victor (+2 on paper, the least certain), Noah and Leo (+1 to +1.5).
- Still at risk: Victor (the short screen is drawn, not yet measured), Salma (facts are flagged, not fixed), Dan and Marcus (two figures for one thing in B, a rounding rule the documents disagree on, Term months the mockups never showed), Maya (motion and the phone's height), Ruth and Priya (Background's place on their screen sizes is not specified, and two false lines Ruth named are not on any list).
- Replay stays flat (about 5.4): nothing in the design aims at it.

## 2. Per customer

Recommend, 1 to 10. Baseline: the round on main this iteration. Concept B: the mockup, where played.

| Customer | Weight | Device | Baseline | Concept B | Expected (range) | Confidence |
|---|---|---|---|---|---|---|
| Maya | .18 | phone 390 | 6 | | **7.5** (6.5 to 9) | medium |
| Olivia | .13 | phone in the test, laptop 1440 in rounds | 5 | 6 | **6** (5 to 7) | low |
| Ruth | .13 | tablet 1024 | 6 | 8 | **7.5** (6.5 to 8.5) | medium |
| Noah | .10 | phone 390 | 5 | | **6.5** (5 to 7.5) | low |
| Priya | .10 | laptop 1440 | 7 | | **7.5** (6.5 to 8) | medium |
| Dan | .10 | ultrawide 3440 | 6 | | **7** (6 to 8) | medium |
| Sam | .09 | desktop 1920 | 5 | 7 | **6.5** (5.5 to 7.5) | low |
| Leo | .09 | stream 1920 | 5 | | **6** (5 to 7.5) | medium |
| Marcus | .08 | desktop 1920 | 5 | | **6** (5 to 7) | medium |
| Ben | .08 | laptop 1440 | 7 | | **7.5** (7 to 8) | medium |
| Salma | .06 | phone 390 | 5 | | **5.5** (4.5 to 6.5) | medium |
| Victor | .05 | 720x450, keyboard | 3 | | **5** (3 to 7) | low |

**Maya (.18).** The design is her three changes word for word: a month of the big crisis, her mission move and at most one more card that is new (S1 to S4); never a card she cannot answer and the ask first (D2, A1); one approval figure (R2, layout section 6); and on the phone the answers in the first view with one pinned line. Her figure: "With all three and a phone layout that shows the answers without scrolling, 9", halved: 7.5. *Behaviour:* reaches the end; a Flashpoint in 15 to 20 minutes; no quit at month 3, because S3 makes the third identical call impossible. *She will say* the month is short again and the result is still the best screen. *Holds her back:* motion that adds up on a phone (section 5), the 100 px the phone layout keeps spare, which a real browser toolbar takes (layout, risks), and the rounding rule if it is left in two versions. *Evidence:* baseline notes; r2 8 on the phone; r1 "a month in under 20 seconds"; K-17.

**Olivia (.13).** On the mockup she chose B (game 7, recommend 6): "It reacts when I touch it." Her first change in B was the result: "one big line (good news, bad news) and hide the decimals". The lead's first fix is that line. Her baseline quit point, month 2's "1 of 7", cannot happen under S1. Concept 6, less half for the mockup, plus half for the fix: 6. *Behaviour:* passes month 2; reaches the end of a Flashpoint only if months 2 to 4 stay about her fire (S1 puts the crisis first; S4 holds a third crisis back). *She will say* the map that moves on each pick is the best part, and the stack line ("Staff handle 4") is admin she did not ask for. *Holds her back:* months 2 and later were never in the mockup; her record has never passed 6 (3, 6, 5, 6, 4, 5). *Evidence:* concept `olivia.md`; baseline first change "Month 1 is one card"; K-17.

**Ruth (.13).** B was her clear choice (8; asked 8, cost 7): she could read every answer, its cost and its consequence, and the "Full story" background was "exactly right". The design keeps it on every scene, in the same place, and keeps it open once she opens it (layout R-6); her baseline first change ("two or three sentences of real background on every crisis screen ... show the terms") is met, and her second (calls that say what the caller wants, no repeated meeting) too. Her first change in B, the strips and Execute at tablet size, is one of the fixes. Concept 8, less half, plus half, less half for the two false lines that "made me distrust the rest" and that no document lists (section 7, point 1): 7.5. *Behaviour:* reaches the end; opens Background on the first scene and leaves it open. *She will say* the background and the map are what she came for, and will name the next untrue line she meets. *Holds her back:* where Background opens at 1024 wide is not specified (section 5); her peace offers lead the result card only if the "world's reply" line names them (section 7, point 6). *Evidence:* concept `ruth.md`; baseline first change "to 8"; K-18, K-14.

**Noah (.10).** His three changes: start on the map with the order menu (B opens on the chart and the mission move is three order cards, partly met); big moves pay off on their own screen, win or fail (R1: the boldest order leads the result with its own art, hit or miss, partly met: the assassination's own scene is still an open assumption); three things a month on a phone and a reason when a button will not work (S1, layout 5.3, met). No stated figure: +1.5 (guess). *Behaviour:* quits later than month 5 (month 7 to 10), may reach the end. *He will say* the failed assassination finally got its own card. *Holds him back:* B on the phone is "busier" (the art director's own risk); he has never scored above 6 in six rounds. *Evidence:* baseline three changes; part 1; record 4, 6, 5, 5, 4, 5.

**Priya (.10).** Her first change is met: every answer names the goals it helps and hurts, never "Mixed" (layout R-5, words), with its whole cost (month-rules C3). Her third is met: real background on each crisis and calls with their own ask. Her second is not: a ceasefire with a cause, the signing table before it, what her month 12 answer did. Her figure for the first, "to 8", halved: 7.5. *Behaviour:* reaches the end. *She will say* the goals on each answer are what she asked for, and ask again why the ceasefire came. *Evidence:* baseline; part 1; K-5, K-14, K-16.

**Dan (.10).** "With 1 and 2 done and forecasts that match results, 8 or 9." Change 1 (show the war: each cause of the front move with its size, breakdowns that add up) is met for approval only (layout: "your choices +5, everything else +2"); change 2 (calls that differ, commitments that come due) half: S3 makes calls differ, nothing makes a promise come due; forecasts are labelled "about" and listed beside what happened (layout section 6, row 8). His change 3, the wide screen, is met on paper: three columns at 3440 and the overlays using the width. About 7. *Behaviour:* plays past month 11 of his Term; still not to 48. *He will say* the calendar is still a rule (W-6 kept) and the calls finally differ; he will test every forecast against its result. *Holds him back:* B's two figures for one fact and the rounding rule (section 5); a thinner month if the call pools are short (month-rules risks). *Evidence:* baseline; K-15, K-22, W-6.

**Sam (.09).** On the mockup: "This is a game screen" (game 8, recommend 7), his first recommend above 6 in seven rounds. His first change in B, A's craft in B's panel, is one of the fixes. By the rule that gives 7; I hold him at 6.5 because he has never scored above 6 before and his other put-offs are not among the fixes: a naval escort shown as tanks in a desert, a line drawn from the home inset across Iran, truncated chips and clipped tally figures, the result picture's borrowed look, four words for "who did it". *Behaviour:* a verdict in three or four months, this time on a month that is about the crisis he picked. *He will say* the map is the board, and point at the first picture that does not fit its answer. *Evidence:* concept `sam.md`; baseline "Rebuild the desk as one staged scene per decision"; record 6, 6, 6, 6, 5, 5.

**Leo (.09).** "With 1 and 2 fixed it is an 8." Change 2, his own wild order as the headline, full card, hit or miss, then in The moments and the share card, is R1 exactly. Change 1, a war that does not end the game, is not in the design. Change 3 in part: the month cut to the crisis and his orders, motion on Execute; no sound. Half of +3, halved, plus a little: 6. *Behaviour:* reaches the end unless he declares war; game over at war again. *He will say* the lead card is the clip, and that the game still ends when it gets interesting. *Evidence:* baseline; K-6, K-13, K-24.

**Marcus (.08).** "With the three changes, 8." Change 2 is met and guaranteed: every call has its own subject and answers, no call sentence twice in a game (S3). Change 3 is met: the reason beside a figure that moved against his order, one value per number (layout section 6). Change 1, 1990's spine, is not: the words document lists 1990's 2026 facts and fixes none of them. Two of three, halved: 6. *Behaviour:* stops at the first factual drift in his 1990 Term (month 3 to 6), no longer at a repeated call. *He will say* the calls are finally about something, and name the next 2020s card in 1990. *Holds him back:* neither mockup shows a Term month; B's map draws a crisis with no place only in the home inset. *Evidence:* baseline; K-25, K-15.

**Ben (.08).** His change 3 is met (the month slimmed to his calls; the mission move offered for the goal that most needs it; "All orders" one tap away from month 1). His change 2 in part (numbers that agree; the result led by his own move, not by the big event and its cause; no score beside his best during play). His change 1, the title marks for a returning player, is not. Guess: 7.5. *Behaviour:* reaches the end both sittings; the verdict's "So close: 55.2 of 56", which brought him back, keeps its decimal (month-rules 6.2). *He will say* the month is quicker; he will ask again for his marks on the title. *Evidence:* baseline; K-3, K-8.

**Salma (.06).** Her change 2 is met: no sayings in asks, labels and goal names, and no sentence cut with three dots anywhere (R-4). Her change 3 in part: calls few and different, but nothing tells her what happened to the people after a crisis. Her change 1, the facts of her region, is flagged in the words document ("Refugees from Israel", Rafah as "West Bank", "our parliament" from a monarch, "your sanctions" from a leader she never sanctioned) and recorded as findings, but "the fixes belong to the month's rules package or to the next history update". Guess: 5.5; 6 if those cards are fixed before Use, 5 if one still shows. *Behaviour:* reaches the end. *She will say* she can read every line now, and her trust stops at the first wrong fact. *Evidence:* baseline "After the first of these I trusted the rest less, also the good cards"; K-25.

**Victor (.05).** His figures: "With the desk visible, 6; with the focus right and no overlaps, 8; with the end fixed, 9." On paper the design gives him the first two: one pinned line at 720x450, the answers in the first view, the focus on the first answer, a ring on every control, nothing under a bar, Escape that returns the focus (layout 3.3, 4.3). Halved: 5.5. Half a point off because none of it is measured yet: the three new audit checks are kit work, and "without either, the short screen's rule is only a picture" (layout, risks). The end is not fixed. *Behaviour:* reaches the end; reads a crisis for the first time if the short-screen rule lands, counts Tab again if it does not. *He will say* whether the first answer is the first stop, in those words. *Evidence:* baseline; part 1; K-2 (his would-miss, the paper as readable text).

## 3. Other scores

| Score | Baseline (twelve) | Expected | Why |
|---|---|---|---|
| Clarity ("I knew what I was being asked") | 5.50 | 6.5 (6 to 7.2) | The ask first, the goals named on each answer, three cards a month. The concept three gave B 8, 8, 8 on "knew what I was asked" |
| Feels like a game | 5.61 | 6.6 (6 to 7.3) | The map that reacts to each pick (all three concept customers), staged scenes, the move leading the result |
| Cost and how to get more (concept question) | not asked | about 7 for the concept three | B scored 6.4 with a PLACEHOLDER in "how to get more"; the earning rule and the "+1 ◆" on goals answer the one thing all three missed |
| Replay | 5.18 | 5.4 (5 to 5.8) | Calls that differ and fewer repeats help a second game a little; no replay feature (Ben's marks, Marcus's rerun) is in the design |

## 4. The concept-tested three, against part 1

| Customer | Part 1 (with its three changes) | Concept B | This forecast | Why it moved |
|---|---|---|---|---|
| Sam | 6.5 | 7 | 6.5 | His concept score is above part 1; held by his history and the art-fit faults |
| Olivia | 7 | 6 | 6 | The concept score is direct evidence; the result fix answers her first change |
| Ruth | 8 | 8 | 7.5 | Background landed as she asked; the false lines she named are on no list |

## 5. Customers still at risk

1. **Victor (.05), the short screen and the keyboard.** The layout gives him exactly what he asked for, and the mockups put the three answers in the first view at 720x450 with no page scroll (the art director's audit). But that audit measured today's rules on the opening view only; the rules that hold his gain (`answers-in-first-view`, `first-focus`, `focus-path`, `pinned-height`) are proposals that need new kit checks. B at 720x450 keeps the chart as "a narrow column where labels and chips crowd" (directions, risks), and at 1024 Ruth already found B's step strip overprinted and Execute below the panel's edge. Protects him: the three checks built and run on B's decision scenes, Background open and the result, at 720x450, in this iteration.
2. **Salma (.06), facts.** The facts check is careful and the flagged cards are named, but none is fixed by the design and the sensitivity review is written for new events only. The line Ruth named in the concept test, "No talks while their troops are on your soil" said by Iran to the United States (the war call's firm answer in `src/core/meetings.ts`), is not on the list at all. Protects her: the flagged cards and that line fixed in Build with a guard each, before Use.
3. **Dan and Marcus (.18), figures.** (a) B shows two figures for one fact: the answer's own size before Execute ("Iran's view +8") and the real change after ("-100 → -91.2"); the art director says it "still needs a test with them". (b) Decimals beside whole numbers (-91.2, 75.5) read as raw engine output (Sam, Olivia); the formatter is specified for percent figures only. (c) The month's rules round percent figures down so the goal test and the shown figure agree; the layout rounds to the nearest and moves the goal test instead. One of the two must be chosen, or Maya's, Ruth's and Salma's "which figure is it?" comes back on the first goal at its threshold. (d) Both play Terms of 48 months; both mockups are a Flashpoint month. Protects them: one rule for every figure the player sees, and one Term month walked in Verify.
4. **Maya (.18), motion and the phone.** The motion budget is sound (one lead per step, 280 ms, any press finishes it, reduced motion gives fades), but B's camera flight is 420 ms against the layout's "at most 300 ms", and B adds a route and chips on every pick and a seal flight when a goal pays. On the phone the mockup of B scrolled 135 px with two elements below the fold, and Olivia's "How much?" figures slid under the bottom bar; the layout's phone budget keeps 100 px spare, which a real browser toolbar takes. Protects her: the 300 ms rule for B too, and the phone audited at 390x700 with "How much?" and Background open.
5. **Ruth and Priya (.23), background.** Much lower than in Plan: Background is one visible tap away on every scene and stays open once opened. Left: the layout says where it opens on the phone, at 720x450, at 1920 and at 3440, not at 1024 or 1440, which are Ruth's and Priya's screens (and Olivia's laptop); in B's narrow panel at 1024 it must open without pushing the answers out of view. Ruth's trust also rests on the two false lines (point 2 and section 7).

## 6. Keep list rows the design touches

| Row | The design's treatment | From the customers' side |
|---|---|---|
| K-1 result card | changed on purpose: the player's boldest order leads, with art of its kind; one plain outcome line first (fix); one big figure | Holds and gains (Leo, Noah, Olivia) if the first line is plain and the art fits. At risk where the lead is a crisis answer with a borrowed scene (Sam: tanks for a naval escort) |
| K-2 the paper | preserved, dark on a pale page, columns at 3440 | Holds. Ruth: a story contradicted her month (an air war with no strike); nothing in the design checks the paper against the player's orders |
| K-4 title globe | untouched; B's camera flies from the world to the crisis | Holds |
| K-5 helps and hurts | preserved and extended: each goal named on both sides | Gains (Priya, Olivia, Ruth) |
| K-6 big moments | restored by R1, carried into The moments and the share card | Gains for Leo and Noah; Leo's war still ends the game |
| K-7 reasons on blocks | restored: an unaffordable card says what it needs and offers the fix; no capital spent without a sentence (fix) | Gains (Ruth, Noah, Maya, Priya) |
| K-8 the reveal | the verdict's "So close" gap keeps its decimal | Holds for Ben; the verdict's fairness (a D with 4 of 5 goals) is not addressed |
| K-9 map orders, W-2 map order cards | extended: B is map-first; the mission move is three order cards; Map mode uses the same scene | Gains (Noah, Dan, Sam) |
| K-10 mission goals | restored by one figure and one count; A's goal cards in B's panel (fix); "+1 ◆" on goals that still pay | Gains (Maya, Olivia) |
| K-11 stamps | preserved: YOUR PICK from A in B's panel (fix), Staff pick, DONE on the result | Holds if the stamp sits clear of the text (Sam, Ruth) |
| K-12 callbacks | preserved; "About your move" calls add callbacks; a held crisis comes a month later | Holds |
| K-13 share card | carries the lead (R1) | Gains for Leo |
| K-14 truth table | untouched | Holds; the most missed thing in the baseline (Ruth, Priya, Salma) |
| K-15 figures from and to | restored by one formatter; levels and a move's change kept apart | At risk: B's two figures for one fact, decimals, the rounding rule (section 5, point 3) |
| K-16 Your call | preserved where advisers disagree | Holds |
| K-17 staff picks, one tap | changed on purpose: one default per scene, the stack one tap, the month in four presses | Gains for Maya; Olivia reads the stack line as admin |
| K-18 briefing | moved: Background one visible tap on every scene, stays open | Gains (Ruth, Priya); its place at 1024 and 1440 open |
| K-19 scene art | preserved as each scene's lead (B: the live feed) | At risk where an answer has no scene of its own (the escort shown with the deployment scene's tanks) |
| K-20 moments, approval graph | words and shapes beside colours; caption fixed | Gains for Victor |
| K-22 forecast and cost | extended: cost on every answer, chance on order cards, forecasts labelled "about" | Gains (Dan, Priya) |
| K-24 NO UNDO | preserved | Holds |
| K-25 era-correct worlds | at risk until the 1990 list is fixed | At risk (Marcus, Dan) |
| K-28 map reacts to each pick (new) | the core of B | Holds by the choice of B; keep it on the phone and at 720x450 where the chart is a band or a column |
| K-29 cost on every answer and the tally (new) | month-rules C3 and the layout: "Free" in words | At risk only from the words document, which says "a free answer shows nothing": the three concept customers praised "Free" |
| K-30 "How much?" with numbers (was W-4) | in the answer's effects line from 1920, one tap below | Holds if it opens without hiding the answer or sliding under a bar (Sam, Olivia) |
| K-31 the desk look's paper craft (new) | stamp, paper and goal cards carried into B's panel (fix) | Holds if the fix lands |
| W-6 calendar | preserved as a rule, shown where it bites | Holds for Dan |
| W-10 large text, no timers | preserved; no auto-advance | Holds; Ruth: no keyboard hints on a tablet |

## 7. What the design still misses that the record asks for

1. **True lines everywhere the player reads** (Salma, Ruth, Marcus). The flagged cards are not fixed by the design; the war call's "No talks while their troops are on your soil", said by a caller who has no troops on the player's soil, is not flagged at all (Ruth: "made me distrust the rest"); nothing checks the paper's stories against the player's own orders (Ruth's air war); 1990 keeps its 2026 facts.
2. **Art that fits every answer, not only orders** (Sam, Olivia). R1's table covers orders; crisis answers borrow scenes (the escort uses the deployment scene: "there is no naval scene"). Olivia's test, "No tanks for a speech", has to hold for answers too. B's routes should not run from the home inset across another country.
3. **One rule for every figure** (Dan, Marcus, Maya, Sam, Olivia): the rounding conflict between the month's rules and the layout, decimals on relations, B's two figures for one fact.
4. **One name for one thing** (Sam's change 2). The documents give the default three names ("Staff pick" in the layout, "Recommended by {minister}" and a "Skip" card in the words, "the cabinet's pick" in the mockup), and the result tags had four words for who acted.
5. **The short screen and the tablet measured** (Victor, Ruth): the new audit checks, B's decision scenes and result at 720x450 and 1024x768, and Background's place at 1024 and 1440.
6. **What became of my peace offer** (Ruth's change 3, Priya). R1 lets a ceasefire proposal lead only over a crisis answer left on its default, and call answers never lead. The words' "world's reply" line covers it only if it names the answer to her offer.
7. **A ceasefire with a cause** (Priya, Ruth, Dan) and **commitments that come due** (Dan's change 2).
8. **A fair verdict** (Salma, Ben, Victor: a D, or "Mission failed", with 4 of 5 goals met). The layout names it as the game designer's; the month's rules do not take it up.
9. **Replay** (Ben's marks and last result on the title, Marcus's rerun of a month). Replay is the furthest of the tracked scores from 7.
10. **A war that does not end the game** (Leo's first change) and **sound on Execute** (Leo). The lowest priority here; it costs Leo the half point between 6 and 6.5.
11. **What happened to the people** after a crisis, not only a number (Salma's change 3). The result card's "one voice" line could carry it.

## 8. The three changes I would make to the spec

1. **One figure, one name, one word, decided before Build.** One rounding rule for every figure the player sees (whole numbers, including relations and estimates; only the verdict's gap keeps a decimal), and the chips after Execute that never show a second figure for the answer's own size; "Free" in words on every free answer (K-29); one name for the default; the layout's 300 ms for B's camera too. This is a lead's reconciliation of four documents, not new work, and it protects Maya, Dan, Marcus and Sam (+0.25 each).
2. **Facts fixed in Build, each with a guard, before Use.** The cards the words document flags for the 2026 world, the war call's firm answer worded for who is on whose soil, and the paper's stories never contradicting the player's own orders in that month. It protects Salma (+0.5), Ruth and Marcus (+0.25 each).
3. **The short screen, the tablet and the phone measured, not drawn.** Build the three audit checks this iteration and run them, with the current rules, on B's decision scenes with Background and "How much?" open and on the result, at 720x450, 390x844 (and 390x700 by hand), 1024x768 and 1440x900; say where Background opens at 1024 and 1440. It protects Victor (+1), Ruth, Olivia and Maya (+0.25 each).

With the three: about **7.0** for the twelve (7.1 for the nine). Two conditions lift it further, about 0.1: a scene of its own for every answer that has none (Sam, Olivia), and the result naming what became of the player's peace offer (Ruth, Priya).

## 9. What I cannot tell

- **Accuracy is unknown.** Part 1 and this part are the first forecasts; the Triage review fills the first row.
- **The concept test was one month on a mockup.** Months 2 to 12, the stack, the earned capital and the new calls were not on screen; the three customers' enthusiasm for B may not carry into a twelve-month game (round 4's lesson: likes did not carry into scores one for one).
- **I have not seen the revised B.** The forecast assumes the lead's six fixes land as described.
- **Nobody has played a Term month in this design**, which is what Dan and Marcus play.
- **The panel's visual scores remain a weak measure.** The owner's verdict on the look outranks the panel's (part 1).
- **Gains are the customers' own figures, halved**, or the concept score adjusted as stated; four rows are guesses (Noah, Ben, Salma, and Olivia's months after month 2).
