# Iteration 5: the month's rules

Tomas, Game Designer, Design stage, work package P5-5. Base: `dev` at 384d97f. Written for the engine engineer (build package B1 in the architect's plan) and for the art director, the UX designer and the content consultant, who stage and word what these rules decide. No product code changes here.

Read for it: the lead's goals as set after the forecast (C1 is the look of C2's month), the advocate's forecast, the architect's review, the game's CLAUDE.md (simulation invariants and balance targets), the balance, architecture and content guidelines, Genesis's design guideline, the twelve baseline notes, and the engine parts that make a month: `src/core/meetings.ts`, `crises.ts` (the director and the defaults), `advisors.ts` (picks, calls, staff orders), `costs.ts`, `turn.ts` (income, decisions, the report's own move), `objectives.ts`, `replay.ts`, `scripts/policies.ts`, `scripts/simulate.ts`, `scripts/seats.mjs`.

Evidence was measured, not guessed: a month census over today's engine (section 1) and the balance harness on a probe of these rules (section 7). The probe was a temporary patch in my worktree with environment switches, run and then removed; nothing of it is committed.

## 0. The rules on one page

| # | Rule | Goal |
|---|---|---|
| S1 | A month is at most three cards, in this order: the big crisis, your mission move, and at most one more card that is new. Everything else is one folded stack the staff handle, with its count and its cost on it. | C2 |
| S2 | The calendar generates a meeting only when it has a reason: at most one leader's call, one staff meeting and one interview or state visit a month, each with its own window; the emergency meetings after a shock stay as they are. | C2 |
| S3 | A leader calls only to ask for something of his own, built from his own situation; he does not call again within six months unless something between you changed, and then he opens on what changed. No call sentence is used twice in a game. | C2 |
| S4 | At most two crises reach the desk in a month. A third waits one month, unless it is a telegraphed threat to your office. | C2 |
| S5 | The calendar limit stays: three meetings attended a month. The screen shows the calendar where the limit bites, never a grey answer with an unexplained reason. | C2, K-7, W-6 |
| D1 | Every card has one default: the crisis's default answer, the deputy for a meeting, Hold this month for the mission move. The stack's staff orders run only with one tap. | C2 |
| D2 | A default costs nothing, left or chosen: no capital of its own and no price for the mission side. Four crisis defaults that cost capital today move that cost to another price. | C2, C3 |
| D3 | A month of defaults is the harness's `none` policy and stays at most 20% wins on every seat; the one tap on the stack is the `staff` policy and stays at most 30% pooled. | balance |
| A1 | Every crisis opens on one plain question that says what is asked, at most 90 characters. The background and the full sentence are one visible tap away, in the same place on every crisis; helps and hurts stay on each answer. | C2, C1 |
| C1 | Capital income stays 2 a month (3 in a Flashpoint, +1 on Analyst), cap 6, no popularity pay. | C3 |
| C2 | Capital is earned by results: +1 the first month each mission goal is met, once per goal. Earned capital arrives with next month's income. | C3 |
| C3 | Every answer and order shows its cost as the capital seal with its number, or "free"; the bank shows what comes next month and how to earn more in one glance. | C3 |
| R1 | The player's own boldest order of the month leads the result card when it ran, hit or miss, with the art of that order. | C1 |
| R2 | One approval figure for one fact: percent figures show as whole numbers rounded down on every surface, and a change is the difference of the two figures shown. | C5 |

## 1. What a month holds today (the census)

A read-only script played today's engine (`dev` at 384d97f) on the 21 flashpoint seats (12 months) and four Term seats (USA, Russia and Ukraine in 2026, the United States in 1990; first 24 months), 4 games each, 1,376 months, with the `guided` policy (Accept all plus the Guide me line), and again with `smart` and `none`. The figures barely move between policies.

| Measure (guided) | Today |
|---|---|
| Crises on the desk in a month: none, one, two, three or more | 12.9%, 78.7%, 8.0%, 0.4% (`none`: 11.2%, 73.3%, 13.7%, 1.7%) |
| Meetings a month | 4.00 every month: two calls, a staff meeting, a visit or an interview |
| Months with more meetings than the calendar's three slots | 100% |
| Things on the desk (crises and meetings) | 4.96 a month; Accept all decides 5.4 items |
| Calls from a leader who called in the four months before | 51% |
| Calls whose sentence was already used earlier in the same game | 75% |
| Calls with the same three answers as an earlier call | 88% |
| Staff meetings on a topic held in the three months before | 71% |
| Interviews | every second month (50%) |
| Crisis defaults that cost capital | 4 templates: the ouster vote (whip, 2), the coup plot (buy off, 1), the nuclear threshold (sanctions and talks, 1), foreign interference (sweep, 1); 147 times in 1,317 months under `none` |
| A card with every answer beyond the bank | never seen |

This is the month the twelve customers described. Maya quit at "the third identical call: same picture, same adviser line, same three answers, and the same sentence Denmark had used a month earlier"; Marcus stopped when Kohl "said the same sentence Kaifu had said in February"; Ruth met "the same economy meeting six times, the same interview, and phone calls from eight leaders that all had the same three answers"; Dan by month 8 found "the calls were two templates with different flags"; Salma would have quit "when Abiy Ahmed called with the same sentence while 30 Egyptians were hostages in his country". And Maya and Ruth hit "Your calendar is full" in a month that had four meetings for three slots, every month.

What customers praised and these rules keep: the first card of each month (Maya: the signing table, the manpower wall), Putin calling twice with two different lines (Maya), the draft age month with "a price that came back as marches a month later" (Ruth: callbacks, K-12), the signing table, one tap for the routine (K-17), "Your calendar is full" as a rule Dan respects (W-6), every refused order saying why (K-7).

## 2. The month's sequence

### 2.1 The three cards (S1)

1. **The big crisis.** The month's first card, staged as its scene. When there are two crises, the first is the higher of: a telegraphed threat to your office (coup plot, streets boiling, ouster vote), an authored crisis of the flashpoint, a follow-up of your own earlier answer, a crisis the engine raised (a pact offer, interference), a drawn crisis; ties go to the one with the larger gap between its answers for the mission.
2. **Your mission move.** The engine's move call (today's `advice.calls` of kind move): up to three orders that push a goal, plus Hold this month. Default: Hold this month (free). Absent when no order can push a goal this month.
3. **At most one more card, and only if it is new.** The first of: a second crisis; an emergency meeting after a shock; a leader's call (a caller your goals name first); a staff meeting on a pressing topic; an interview or a state visit. Under S2 and S3 everything the calendar generates is new by construction, so "new" needs no test of its own on the screen.

**The stack.** Everything else is one folded item at the end of the sequence: "Your staff handle the rest", with its count and the capital it would spend (for example "3 things, ◆ 2"). Opening it shows each item with its default and the staff's pick; one tap ("Let your staff handle it") approves the staff's picks, which is today's Choose all recommended (K-17 kept, now one tap on one place). Nothing in the stack is a crisis: crises are never folded.

**Month 1.** The opening crisis is the only card until it is answered; then the mission move is offered as "Your first move", default Hold, and Execute is available from the first answer. No stack in month 1: the calendar goes to deputies, as today's simple month 1 does. (Olivia: "Month 1 is one card: a picture, one sentence, three big answers." Sam's one real decision was the capital trade on the move in month 1, so the move stays, second and optional.)

**Count.** With S2 to S4 the sequence holds three cards or fewer in every month, and the stack is small (section 7.3 measures it).

### 2.2 What the calendar generates (S2)

The engine keeps generating the calendar on its own seeded stream (`combineSeed(seed, 900_001 + turn)`), so the main stream is not touched. It generates less:

| Meeting | Today | From iteration 5 |
|---|---|---|
| Emergency meetings (war cabinet, a nuclear strike, an ally lost, a collapse, a regime change, and the great power's call with them) | after a shock, up to 2 | unchanged |
| Leader's call | 2 every month (1 after a shock) | at most 1 a month, none in a month with an emergency call; only from a leader with an ask of his own (S3) |
| Staff meeting | 1 every month, the most pressing topic not held in the last 2 months | at most 1 a month, only when a topic passes its mark (table below), not within 4 months of the same topic unless its measure got 10 points worse since |
| Interview | every odd month | only when there is something to answer for: your own move led last month's paper, approval moved 5 or more last month, or a scandal crisis resolved; not within 4 months of the last |
| State visit | every even month | only when a friend's view of you crossed 60 upward last month or you signed a pact in the last two months; that friend visits; not within 6 months of the last |

Staff topics and their marks (the topic is held only when its mark is passed):

| Topic | Mark |
|---|---|
| The front | at war, and the front moved 5 or more against you last month or stands below 45 |
| The polls | approval below 45, or within 5 of an approval goal's need, or down 4 or more last month |
| The economy | growth below 1%, or down a point or more since three months ago |
| Unrest | stability below 50, or down 5 or more last month |
| Intelligence | foreign covert damage last month (a "Foreign covert" cause in the report) |
| A back channel | a historical rival at -40 or worse that has not called in six months |
| A leak | a scandal crisis or a failed covert order of yours last month |
| A hot zone | the zone's violence rose last month |

The calendar limit (S5): `MEETING_SLOTS` stays 3. With this cadence a month rarely has more than three meetings (only after a shock with two emergency meetings and a call or staff meeting), so the limit bites seldom; where it does, the stack's header shows the calendar ("Calendar: 3 of 3, the rest go to your ministers") and each meeting card past the third says before the press that a minister takes it. Dan's rule stays a rule, and Maya's grey answer cannot appear.

### 2.3 Calls that differ (S3)

**Each leader asks for something of his own.** A leader calls only when one of these holds for him, in this order; the first that holds is his ask, and its answers name the ask:

| Ask | When | What the answers do |
|---|---|---|
| Terms | he is at war with you | talks on terms, demand withdrawal, hang up (today's war call) |
| Take my side | he is at war with someone else, not you | back him (relations up with him, down with his enemy), stay out, warn him |
| About your move | you ordered something on him last month: court, denounce, sanction, strike, troops on his border, a spy caught | answer to that order: a callback ("Your troops on our border...") |
| Me or my rival | he is a pact partner or holds you at 50 or more, and you are on speaking terms with his historical rival | choose him, keep both, tell him it is your business |
| The hot zone | his region has an active hot zone you can act on | aid, mediation, stay out |
| Trade | he holds you at 0 or more and is a great power or an energy exporter | grant (growth, a small price at home), bargain, decline |

Every ask has the deputy as its default ("Let the foreign ministry take it", free). A leader with none of these asks does not call. No call answer pays capital (5.6: measured and rejected).

**The window.** A leader who called does not call again within six months, unless something between you changed: the front moved 8 or more, his view of you moved 15 or more, a war between you started or ended, a pact between you was signed or broken, or you ordered something on him last month. Today the window is three months and both top callers are marked as having called even when only one is used, and emergency calls are never recorded; both gaps close.

**The second call is kept and widened.** Putin calling twice with two different lines is praised (Maya). Today only a war call has a second form. From iteration 5 every ask has its "again" lines: the second call opens on what changed since the first ("The front has moved since we last spoke", "You have courted our rival since our last call").

**No sentence twice in a game.** Each ask has a pool of lines (at least four, plus at least two "again" lines). The engine marks each line it uses (`director.lastUsed` key `meet:line:<ask>:<n>`) and never picks a used one again in that game; when an ask has no line left, that leader does not call this month and the next candidate may. Marcus's rule, "no text should repeat in a campaign", becomes a guarantee. The content consultant writes the lines (assumption 10.3).

### 2.4 A second crisis, and a third held back (S4)

Two crises reach the desk in 8% of months (14% under `none`) and three in 0.4% (1.7% under `none`). Two fit the sequence: the second crisis is the one more card. A third would break "at most one more card", so it waits:

- At the end of a month, when more than two crises would be on next month's desk, the lowest by the order of 2.1 waits one month. A telegraphed threat to your office never waits (the deposition invariant: every non-election deposition is telegraphed first).
- A waiting crisis keeps the decision it was built with: it goes into a new director field, `held`, and is put back next month with its turn and deadline moved by one. It is not rebuilt, so it draws nothing from the generator a second time; its headline effects already applied when it was raised. A crisis waits at most once; if the desk is full again, it shows anyway.

### 2.5 The call pools (data for B1 commit 5)

The six asks of 2.3 are written as data in `call-pools.json`, beside this file (Build, work package P5-15). B1 copies them into `src/core/meetings.ts`; the file is the source of the words and numbers, not a file the game loads.

- **Shape.** `asks` holds one entry per kind (`terms`, `side`, `move`, `rival`, `zone`, `trade`) with `when` (the condition of 2.3, made exact), `answers` (three, each `id`, `label`, `description`, `you`, `effects`, `tension`, and for one border answer `actions`), `lines` (first calls) and `again` (second and later calls). About your move has four `families` instead (`strike`, `border`, `pressed`, `courted`), each with its `orders`, answers and lines; the first family that holds is used, in that order. Every kind keeps today's free default (`default`: the foreign ministry, relations -1 with the caller), worded by B1 commit 2.
- **Lines.** Each line has `n`, `says` (the caller's sentence, shown in quotes as today) and `ask` (the card's first line). Used-line key: `meet:line:<kind>:<n>`, with the family for About your move (`meet:line:move.border:2`) and `again` before the number for second calls (`meet:line:terms:again:3`). A second or later call takes an unused `again` line whose `news` matches what changed (`front_his`, `front_yours`: the war moved 8 or more the caller's way or yours; `warmer`, `colder`: the caller's view of you moved 15 or more), else an unused `any` line, else an unused first line, else no call.
- **Placeholders.** In text: `{Country}` and `{country}` (the caller, with its article, capitalised or not), `{Enemy}`/`{enemy}`, `{Rival}`/`{rival}`, `{zone}` (with its article). In effect keys: `@caller`, `@enemy`, `@rival`, `@zone` (ids). No leader's name goes into an ask: the longest title and name is 60 characters.
- **Sizes.** 74 lines: Terms 6 and 8 again, Take my side 6 and 3, About your move 18 and 8 over its families, Me or my rival 5 and 2, The hot zone 5 and 2, Trade 8 and 3. A Term of 48 months has about one call a month, so a pool can run dry late in a long game; then that kind stops calling, as 2.3 says.
- **Words.** Every ask 5 to 14 words filled with "the United States", at most 90 characters filled with "the United Arab Emirates" in every placeholder, ending in "?"; labels 2 to 6 words; descriptions at most 12; each answer's "You ..." line at most 12, past tense. No line in a war call names troops, soil, a border, a front or a withdrawal (Ruth), so every Terms and Take my side line is true of a war at sea or in the air; the border family speaks of troops only because that order put them there. No parliament, no sanctions (no such order exists), no season, no capital city for a government, no era-bound thing. Checked by a script against the glossary's banned patterns and these rules: no problems.
- **Numbers.** No answer pays capital, the bold answers cost ◆ 1 at most (Help them quietly, Offer to make amends, Keep both friendships, Offer to mediate), no answer moves the caller's relations by more than 6 or growth by more than 0.1, and growth on Trade stays today's +0.1. Scored by the harness's own answer value (`optionValue` in `scripts/policies.ts`), each kind's best answer is no stronger than today's template it replaces, with the caller a mission country or not (Terms 1.30 and 5.50 as today; Trade 1.15 and 4.30 as today; the others lower or equal). So the asks should not lift guided or callpush toward their ceiling of 90; B1's 36-game run confirms it on the built calls.

## 3. Defaults (D1 to D3)

**D1. One default per card.** A crisis: its `defaultOptionId` (else its first answer, as today). A meeting: the deputy. The mission move: Hold this month. The stack: the staff's orders do not run unless approved with one tap, as today ("Staff-proposed orders hold no political capital or slot until approved"). Execute runs every default left open, as today.

**D2. A default costs nothing, left or chosen.** Three parts:

1. Four crisis defaults cost capital today. Each keeps its answer and moves the capital cost to another price on the same answer, so the default is free and still not a free lunch:

| Crisis | Default | Today | From iteration 5 |
|---|---|---|---|
| Ouster vote | Whip the votes | coup shield 5, legitimacy -2, ◆ 2 | coup shield 5, legitimacy -3, approval -2 |
| Coup plot | Buy the generals' loyalty | gdp -0.4%, coup shield 4, ◆ 1 | gdp -0.6%, coup shield 4 |
| Nuclear threshold | Coordinate sanctions and talks | allies +5, the rival -6, ◆ 1 | allies +4, the rival -6, approval -1 |
| Foreign interference | Counter-intelligence sweep | intel +20, stability +3, ◆ 1 | intel +20, stability +2, approval -1 |

   The content consultant may reword the descriptions ("Committee seats, pork projects, phone calls at midnight" now costs approval, not capital); the numbers are mine.
2. The mission side's price (`PUSH_PC`, +1 on an answer that helps a primary goal when another helps none) never applies to the default, chosen or left. Today a player who explicitly chooses a priced default pays 1 more than one who skips the card, which is a trap with no meaning.
3. As a result a crisis always has a free answer, so "every answer is beyond the bank" cannot happen; the `affordablePool` fallback in `advisors.ts` becomes a guard, not a hope. Meeting deputies and Hold this month are free already.

**D3. A month of defaults must not win.** A month in which the player leaves every card on its default and approves nothing is exactly the harness's `none` policy: crisis defaults, deputies, no orders. Approving the stack with one tap is the `staff` policy. The bands that hold them: `none` at most 20% on every seat (CLAUDE.md), `staff` at most 30% pooled, at least `none`, no seat above 60% (the D-84 bands). Section 7 measures both under these rules.

Why the defaults are priced rather than switched to a free answer: the free answers on these four cards are the strong ones (the inquiry, the purge, the public exposure). Making them the default would hand the passive player the best line. Moving the cost keeps the default a holding answer that costs something real.

## 4. The ask line (A1)

Every crisis carries a short question, `ask`, that the card shows as its first line, before the title's scene and the answers.

Rules for the line:

- One question, at most 90 characters, ending with "?".
- It says what is being decided, in plain words; when someone asks, it names them ("Washington asks: ...").
- No figures, no names of terms outside the glossary, no abbreviations (Salma, Ruth: "snapback", "the Quad", "ISW"), no em or en dashes.
- It never says which answer is right.
- Background and the full sentence stay one visible tap away, in the same place on every crisis (Ruth found "What is going on here?" only after she had finished; Salma could not open a sentence cut with three dots). Helps and hurts stay on each answer (K-5; Priya's first change).

Examples, from crises the customers met:

| Crisis | Ask |
|---|---|
| The free economic zone | Washington asks: will you hand unoccupied Donetsk to an international zone? |
| Blackout winter | Your grid is failing: how do you get the country through the winter? |
| The signing table | Do you sign a ceasefire that leaves a fifth of Ukraine behind the line? |
| The January clock | Do you strike Iran's navy now, or keep the pause? |
| The empty canal | Do you cut bread subsidies to unlock the IMF loan? |
| Refugees at Aswan | Do you keep the border open to Sudan's refugees? |

Meetings get the same field: a call's ask is the question its ask kind poses ("Putin asks: will you talk terms now?"), built by the template.

Where the lines come from: 47 crisis templates (`crises.ts`, built from the world, so their asks use the same names as their text), 112 authored crises (`data/flashpoints/*.json`), the opening crises (`opening.ts`), and the call asks. The content consultant writes them and I review them against these rules; a line is content, so no generator draw changes. Where a line is missing the screen falls back to the title, so older saves load and show.

## 5. Capital you can read (C1 to C3)

### 5.1 What stays

Income 2 a month (3 in a Flashpoint, +1 on Analyst), cap 6, carry-over, the order costs in `costs.ts`, the mission side's price, and no popularity pay. The popularity pay was removed in round 3 because "address and reform every month" paid for itself above 70% approval; any rule that pays for a level of approval, stability or relations reopens that loop, because the orders that raise those levels cost capital and would pay back.

### 5.2 How to earn more (C2)

One way, a result: **a goal met, +1 ◆.**

- Each primary goal of the mission pays once a game, the first month it turns met: unmet at the start of the month, met at its end. A goal already met at the start of the game pays only if it is lost and won back.
- Where the mission has no primary goals (an electoral Term, a Flashpoint's "Weather the storm"), its bonus goals pay the same way, so every mode has a way to earn.
- It cannot loop: there are as many payments as goals. It rewards the thing the game is about, and it makes the mission sheet the place to look for capital.
- Earned capital arrives with next month's income and the cap applies to the total: at ◆ 6 an earned point is lost, and the screen says so ("Full: +1 lost").

In the probe a guided player earned about 2 ◆ a Flashpoint (145 over 72 games on the Ceasefire and Hormuz seats), against 36 of income: small in the arithmetic, and a visible moment each time.

### 5.3 Numbers

| Item | Value | Where |
|---|---|---|
| Income | 2 (3 Flashpoint, +1 Analyst) | `costs.ts` `politicalCapitalIncome`, unchanged |
| Cap | 6 | `PC_CAP`, unchanged |
| A goal met | +1, once per goal, primary goals (bonus goals where there are no primary ones) | new `GOAL_PAY = 1` in `costs.ts` |
| Earned in a Flashpoint, guided play | about 2 | probe, section 7 |

### 5.4 What the player sees (C3; staged by the UX designer and B3)

- **The bank**: the capital seals with the figure, "◆ 4 of 6". One tap (or hover) opens one glance: "Each month +3. Meet a goal: +1 (2 goals still pay). Holds 6: what is over is lost."
- **Every cost on its action**: each answer and each order shows its cost as the seal with its number, "◆ 2", or "free"; the default answer always reads "free". The cost is the whole cost (its own capital plus the mission side's price), the figure `CallCard.pc` already computes.
- **The goals**: on the mission sheet and the mission line each goal that still pays wears a small "+1 ◆".
- **The result card**: the capital line says where it went and what comes: "◆ 1 left. Next month +3, and +1: goal met, Ceasefire holds." When a goal pays, its seal flies from the goal to the bank (the existing `SealFlight`), skippable and off with reduced motion.

Words: no new term. The capital term (`TERMS.capital`) keeps its name; its definition gains the earning line: "What your orders cost. You get +2 each month (+3 in a Flashpoint) and +1 the first time you meet each goal, up to ◆ 6. Unspent capital carries over." The content consultant may reword it.

### 5.5 What changes in the rule in CLAUDE.md

Today: "Political capital is flat: 2 per month (3 in FLASHPOINT, +1 on ANALYST), cap 6, no popularity bonus."

Proposed: "Political capital: 2 per month (3 in FLASHPOINT, +1 on ANALYST), cap 6, no popularity bonus; +1 with next month's income the first month each primary goal is met (bonus goals where the mission has no primary goal), once per goal. Crisis defaults and meeting deputies cost none."

"Flat" goes, because capital is no longer only income; "no popularity bonus" stays, because the loop it closed stays closed. It is a balance change: B1 records it in Genesis with the harness numbers of section 7, measured again at 36 games on the build.

### 5.6 Rejected

| Way to earn | Why not |
|---|---|
| A friend's backing: +1 when you grant a friend's ask on a call (my first proposal) | measured and dropped. Priced in approval (-1 a grant) it cut `smart` from 79% to 54% in the Flashpoints and from 95% to 58% in Term: the policies took every grant and paid approval each time, and capital sat at the cap in 76% of months. Priced on rivals instead, with the new calendar, it pushed `callpush` to 90.9% (ceiling 90) and guided play's months at the cap to 65% (band at most 45). It also turns calls back into one capital button, the repetition the customers named |
| Every goal pays, bonus goals included | measured: guided play at the cap in 48% of months, over the 45% band; primary goals only: 42% |
| Approval above a mark | the round 3 loop: an address costs ◆ 1, raises approval, pays ◆ 1 back |
| A standing income while an ally holds you high | passive income that courting buys once and then collects forever; the seats with natural allies get richer |
| A refund when a mission order succeeds | a ◆ 1 mission order becomes free every month (court the same country forever) |

## 6. The result card and one figure (R1, R2)

### 6.1 The player's own move leads (R1)

Today the report's own move (`report.yourMove`, chosen in `turn.ts`) is the largest change by size, with +8 for a crisis and +15 for an order only when it worked and its label names a war, a ceasefire, a pact, a strike or a coup. So Leo's assassination of Taiwan's president ("two men in armchairs") and Noah's failed assassination of Iran's leader ("FAILED in small print in the paper") lost the lead to a crisis answer.

The rule: when the player gave a bold order this month and it ran (DONE, PARTLY or FAILED; not REFUSED or NO_EFFECT, which never ran), the boldest one leads the result card, hit or miss. Boldness by order type:

| Rank | Orders |
|---|---|
| 1 | nuclear strike, declare war |
| 2 | assassinate, coup, airstrike |
| 3 | sabotage, destabilize, support rebels, misinformation, break alliance |
| 4 | mobilize, deploy to the border, propose ceasefire, mediate, propose alliance |

Ranks 1 to 3 always lead over any crisis answer; rank 4 leads over a crisis answer the player left on its default. Without a bold order, today's rule stands. The war of the month still never takes the player's own move (it can lead the paper).

**Art that fits the move** (the art director stages it; B2 owns `kinds.ts` and the art): the lead's scene comes from the order type, never from a crisis template when the lead is an order, and a failed order shows the failure on its own scene (the existing outcome stamps: FAILED, REFUSED). The table the guard checks:

| Order | Scene today | Allowed scenes |
|---|---|---|
| Declare war | address | address, war room, deployment |
| Airstrike | airstrike | airstrike |
| Assassinate, coup | covert | covert, or a new scene of its own (assumption 10.2) |
| Sabotage, destabilize, rebels, misinformation | covert | covert |
| Address the nation | address | address, tv interview |
| Court, alliance | summit, signing | summit, signing |
| Ceasefire, mediate | ceasefire | ceasefire, signing |
| Mobilize, deploy | deployment | deployment, war room |

Olivia's "No tanks for a speech" is the test: a peaceful order never gets a military scene, and a military order never gets a peaceful one.

The lead is carried into The moments and the share card (K-6, K-13): B4 reads `report.yourMove` there too.

### 6.2 One figure for one fact (R2)

- **Percent figures** (approval, stability, legitimacy, and any goal on them) show as whole numbers **rounded down**, on the bar, the result card, the mission line and sheet, the paper and the end. Goal needs are whole numbers, so a goal is met exactly when the figure shown reaches its need: 55.6 reads 55, and "56%+" is unmet on every surface. No engine change: the engine keeps testing the raw value, and rounding down makes the shown figure agree with the test.
- **A change is the difference of the two figures shown**: "approval 50 to 57" says +7 wherever it appears, never "+5" for the answer's own effect beside it. Where the answer's share is shown, it is labelled as a share ("your answer +5, everything else +2, the month +7").
- **Score points are never called approval** (the reveal's `score.approval` is score points, 0 to 50).
- **Estimates of other countries say "estimate"** (the forecast's point: one figure does not erase belief and truth).

This is B4's formatter (`lib/numbers.ts`); the rule is here so the result card, the goal line and the capital line agree on one rounding. The verdict's "So close: 55.2 of 56" (Ben's reason to come back) is a gap, a different fact, and keeps its decimal.

## 7. Balance

### 7.1 How it was measured

The harness (`scripts/seats.mjs` on the 21 flashpoint seats, `scripts/simulate.ts` on the six Term seats of the bands spec), 12 games per seat and policy, on `dev` at 384d97f, then on a temporary patch in my worktree with a switch per rule group (removed afterwards, nothing committed):

- **goal pay**: +1 the month a goal turns met, once per goal; first on every goal, then on primary goals only;
- **backing**: the friendly call's "Promise full support" as a grant with +1 next month, priced first in approval (-1), then on rivals (-2);
- **free defaults**: the four defaults of D2, and no price on a default;
- **calendar**: one call a month from a salient leader not heard from in six months, a staff meeting only above an urgency mark and not within four months of the same topic, an interview one month in four, a visit one in six. An approximation of S2 and S3: it keeps today's call texts and answers, so it measures the cadence, not the asks.

At 12 games the baseline matches iteration 4's 36-game numbers within a point (smart 79.0 against 78.4, guided 86.1 against 85.5, staff 12.7 against 14.0), so 12 games is enough to see direction; B1 measures the built rules at 36.

### 7.2 Results

Flashpoints, 21 seats, pooled wins (months at the capital cap):

| Policy | Band | Today | Goal pay, every goal | + backing, approval price | Free defaults | Calendar | Every goal + free defaults + calendar | + backing, rival price | **The design: primary goals + free defaults + calendar** |
|---|---|---|---|---|---|---|---|---|---|
| smart | 70 to 95 | 79.0 (39) | 79.4 (47) | 54.4 (76) | 77.8 (42) | 75.9 (38) | 76.6 (49) | 75.8 (67) | **76.2 (45)** |
| guided | 65 to 90, cap at most 45 | 86.1 (33) | 85.4 (43) | 73.0 (77) | 87.3 (36) | 83.4 (33) | 88.6 (48) | 89.0 (65) | **87.8 (42)** |
| callpush | at most 90 | 86.6 | 86.6 | 73.8 | 87.3 | 85.0 | 89.0 | 90.9 | **88.1** |
| callhold | at least 65 | 71.8 | 73.4 | 55.2 | 72.2 | 68.7 | 73.8 | 77.3 | **72.2** |
| staff (one tap on the stack) | at most 30, at least none | 12.7 | 12.7 | 7.1 | 12.7 | 4.8 | 4.8 | 4.0 | **4.8** |
| none (a month of defaults) | at most 20 every seat | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | 0.0 | **0.0** (no seat above 0) |
| random | 15 to 45 (exempt, known gap) | 8.7 | 9.1 | 7.1 | 8.2 | 11.0 | 11.4 | 11.4 | **11.4** |

The bands spec's own seats (Term USA, Ukraine, Israel, Taiwan, Germany, Iran, and Hormuz USA, Water War Pakistan, Ceasefire Ukraine). An electoral Term has only bonus goals, so under the design they pay: its Term figures come from the run where every goal pays, its flashpoint figures from the primary-goal run:

| Measure | Band | Today | The design |
|---|---|---|---|
| smart pooled (Iran's Term exempt), lowest seat | 70 to 95, no seat under 65 | 92.8, 75 | 93.8, 83 |
| none, highest seat | at most 20 | 0 | 0 |
| random pooled | 15 to 45 (exempt) | 12.0 | 5.3 |
| Term smart, five seats (Iran apart: 0 in every run, exempt) | | 95.0 | 98.4 |
| Term staff, five seats | | 18.4 | 16.8 |
| tension, median of the Term seat medians (smart) | 45 to 70 | 45 | 45 |

What the numbers say:

1. **A month of defaults does not win.** `none` stays at 0% on every flashpoint and Term seat under every variant; the free defaults change nothing for it (the passive player never spent its bank anyway). The one tap on the stack (`staff`) falls from 12.7% to 4.8%: with fewer meetings, Accept all has fewer free gains to collect.
2. **Goal pay is neutral on wins and visible in capital.** On its own it moves no pooled win by more than 1.6 points and adds 8 to 10 points of months at the cap. On every goal, combined with the calendar, guided play sits at the cap in 48% of months, over its 45% band; on primary goals only, 42%. Hence C2 pays primary goals.
3. **Backing breaks the game at today's call rates.** See 5.6.
4. **The calendar costs good play two or three points.** The attended meetings' small gains go (smart 79.0 to 75.9, guided 86.1 to 83.4 alone); goal pay and free defaults give them back (76.2 and 87.8). `callhold` keeps above its floor (72.2).
5. **Seats that moved 20 points or more** (today to the design): guided, callpush and callhold on Ceasefire USA (58, 67, 33 to 92, 92, 83), callhold on Bab al-Mandab Saudi Arabia (33 to 58) and Water War Pakistan (100 to 67), staff on Quarantine Taiwan, Scarborough China and both Water War seats (down to 0 to 25), random on Scarborough China, Water War India, Bab al-Mandab Emirates and Term Taiwan and Germany. B1 runs these at 36 games.
6. **Random falls further below its band** (12.0 to 5.3 on the bands seats): random plays two random orders a month and loses the free meeting gains. The band is exempt as a known gap; this widens it. Not a reason to keep repeated meetings, but the Verify report should say it.

### 7.3 The month, measured again on the design probe

The census of section 1 on the probe (guided, same 25 seats and games):

| Measure | Today | The design probe |
|---|---|---|
| Meetings a month | 4.00 | 1.73 |
| Months with more meetings than the three slots | 100% | 0% |
| Things on the desk (crises and meetings) | 4.96 | 2.68 |
| Items Accept all decides | 5.4 | 3.1 |
| Calls from a leader heard in the four months before | 51% | 4% |
| Staff meetings on a topic held in the three months before | 71% | 0% |
| Interviews | 50% of months | 25% |
| Crisis defaults that cost capital | 64 (147 under `none`) | 0 |
| Call sentences already used in the game | 75% | 56% (today's texts; the line pools of S3 make it 0 by construction) |
| Calls with the same three answers as an earlier call | 88% | 77% (today's templates; the asks of S3 give each its own answers) |

With S3's asks and line pools, the last two rows are what B1's month guard checks at zero.

## 8. For the build

Everything stays deterministic: new choices draw from the calendar's own stream in a fixed order, or from nothing at all. No `Math.random`, no clock, sorted iteration over maps and keys.

### 8.1 Each rule: the engine change, the interface change, the guard

| Rule | Engine (B1 unless named) | Interface | Test or guard |
|---|---|---|---|
| S1 the sequence | `advisors.ts` `buildAdvice` adds `sequence: { lead, move, more, stack }` (item ids) by the order of 2.1; no draws. The harness's Accept all family takes the stack as the routine | B2: `lib/agenda.ts` renders `advice.sequence` as three staged cards and the folded stack; month 1 as in 2.1 | new `tests/core/month-rules.spec.ts` (24 months, every mode, several seeds, `guided` and `none`): at most 3 cards; the lead is a crisis whenever one exists; no crisis in the stack; `more` follows the order of 2.1 |
| S2 the calendar | `meetings.ts` `generateAgenda`: at most one call, one staff meeting, one interview or visit; constants `CALL_WINDOW = 6`, `STAFF_WINDOW = 4`, `PRESS_WINDOW = 4`, `VISIT_WINDOW = 6` and the staff marks; triggers read from last month's report and the director | none beyond S1 | month-rules spec: at most one of each a month; no staff topic inside its window unless 10 worse; an interview only with a trigger; the meeting, repetition and drama specs rewritten where they pin today's counts, each finding still checked |
| S3 the calls | `meetings.ts`: `askOf(world, player, other)` returns an ask or none; callers ranked among leaders with an ask; `callMeeting` builds by ask from line pools; used lines kept in `director.lastUsed` (`meet:line:<ask>:<n>`); `callNews` widened (a war started or ended, a pact signed or broken, your order on him last month); mark only the caller used; record emergency calls. `Meeting` gets optional `ask` and `askKind` | B2: the ask as the call's first line; the caller's silhouette or the adviser's portrait | month-rules spec: no caller inside six months without news; no call sentence twice in a game; every call has an ask; a second call opens with an "again" line |
| S4 the third crisis waits | a small module beside `turn.ts` (for example `src/core/desk.ts`, assumption 10.4) called at the end of the month; `director.held` (optional, default empty); `runDirector` puts held decisions back first | none | month-rules spec: never more than two crises on the desk; a telegraph never waits; a held decision comes back next month unchanged but for its turn and deadline, and waits at most once; determinism spec |
| S5 the calendar limit | none (`MEETING_SLOTS` stays 3) | B2 and B3: the calendar on the stack's header; a meeting past the third says before the press that a minister takes it | the W-6 guard stays; a UI spec: no meeting answer is disabled without its line |
| D1 one default | none | B2: the default marked "free" on every card | covered by D2 |
| D2 free defaults | `crises.ts` the four defaults of section 3; `turn.ts` `resolveDecisions` gives the default no price, chosen or left; `missionImpact.ts` `itemPrices` leaves the default unpriced so advice and screen agree; `affordablePool`'s fallback becomes an assertion | B2 and B3: the default reads "free" | a content test: every `defaultOptionId` in the templates (built on fixture worlds), the opening crises and the flashpoints costs no capital; month-rules spec: no default costs capital, never a card with every answer beyond the bank; `tests/core/your-call.spec.ts` changes where its fixture prices the default ("If you leave it: answer a · ◆ 1", "4 minus the default answer's cost") |
| D3 passivity | none | none | the balance bands (`tests/balance/bands.spec.ts`, opt-in) and B1's harness runs at 36 games on the seats of 7.2 (point 5) |
| A1 the ask line | optional `ask` on the crisis draft, `PendingDecision` (`types.ts` and `gameStore.ts` together), the flashpoint schema and JSON, `opening.ts`, and `Meeting` | B2: the first line of the card, the background one visible tap away in one place, falls back to the title | a content test: every template, authored and opening crisis has an ask of at most 90 characters ending in "?"; the glossary and repo-style tests cover its words |
| C1, C2 earned capital | `costs.ts` `GOAL_PAY = 1` and `earnedCapital(world, metAtStart)` (primary goals; bonus goals when there is no primary one); `turn.ts` reads which goals are met at the start of the month and, in phase 10, adds the earned amount to the income under the cap; director field `goalsPaid` (optional, indexes of the goals paid); the report gets `capital: { start, spent, income, earned: [{ goal, amount }], lost, end }`; `availability.ts` says the earned part in its refill line ("+3 next month, +1 goal met"); the payload adds the number of goals that still pay | B3: the bank's one glance, the cost seals; B4: the result card's capital line, "+1 ◆" on goals, the seal flight | new `tests/core/capital-earned.spec.ts`: a goal pays once (met, lost, met again: one payment); a goal met at the start pays only when lost and won back; a bonus goal pays only when the mission has no primary goal; the payment arrives with next month's income; nothing lifts the bank above 6; the report's capital block adds up (start - spent + income + earned - lost = end); the existing `triage-iter4` and `ui-staff-picks` specs move with the capital words |
| C3 costs you can read | none beyond the payload above | B3: every answer and order shows the seal and its figure or "free"; B1's glossary entry | `ui-availability` and `ui-orders-parity` unchanged; the glossary test |
| R1 the move leads | `turn.ts` the report's highlight: a bold order that ran (DONE, PARTLY, FAILED) gets the boldness rank of 6.1 over crisis answers | B4: the result card, The moments and the share card lead with `report.yourMove`; B2: `kinds.ts` scenes by order type, new art if the art director adds it | a core test: a failed assassination in a month with a crisis gives `yourMove.ref = "order"`; a UI spec: the result card's scene for each order type is in the table of 6.1 |
| R2 one figure | none | B4: `lib/numbers.ts` rounds percent figures down everywhere; changes as differences | B4's guard: the same month's approval reads the same on every surface |

### 8.2 Saves, benchmarks and the order of commits

- **A rules version on saves.** `RULES = 2` in `replay.ts` (a save with none is version 1); `newGame` stamps `origin.rules`; `branchRefusal` refuses a branch across versions with a plain reason ("This game was played under earlier rules: you can play it on, but not branch it."). A save in progress plays on: its current month's calendar was made under the old rules and next month's under the new; `held` and `goalsPaid` start empty. Guard: the seats-replay spec, and a new test that a version 1 save refuses a branch and a new save branches.
- **Benchmarks.** `costs.ts` is fingerprinted, so the earned capital makes them stale on its own: regenerate with `npm run bench:reveal` and commit `data/benchmarks/` once, at the end of B1. Widen the fingerprint to `meetings.ts` and `advisors.ts`, as the architect proposed, so a later calendar change cannot leave the ladders stale.
- **The order of B1's commits.** (1) The terms and the optional types (`ask`, `askKind`, `held`, `goalsPaid`, `report.capital`, `origin.rules`) in `types.ts` and `gameStore.ts` together, and the glossary: merged at once so B2 to B4 can start. (2) Free defaults (D2). (3) The ask lines on crises (A1) as the content consultant delivers them. (4) Earned capital (C1, C2). (5) The calendar and the calls (S2, S3), with the line pools. (6) The third crisis waits (S4). (7) The move leads (R1). (8) The sequence in the advice (S1). Then the harness at 36 games on the seats of 7.2 (point 5), the benchmarks, and the docs: `docs/GAMEPLAY.md` (the month, capital), `docs/ARCHITECTURE.md` (the calendar), CLAUDE.md (the capital rule of 5.5, the calendar line).

## 9. Keep list rows

| Row | How these rules treat it |
|---|---|
| The first card of each month (praised) | preserved: the big crisis is always the first card (S1) |
| Leaders calling twice with different lines (praised) | preserved and widened: every ask has "again" lines that open on what changed (S3) |
| The signing table (praised) | preserved: an authored crisis, never folded, never held back unless a third crisis and below a telegraph (S4) |
| K-1 result card | extended: the player's own boldest order leads it with its own art (R1) |
| K-5 helps and hurts on cards | preserved on every answer that remains (A1) |
| K-6 big moments | restored: the player's move leads, hit or miss, and is carried into The moments and the share card (R1) |
| K-7 reasons on blocked things | restored on the month screen: no card is ever all blocked (D2), the calendar shows where it bites (S5) |
| K-10 mission goals and bar | preserved; each goal that still pays shows "+1 ◆" (C3); one figure (R2) |
| K-12 callbacks and delayed consequences | preserved; "About your move" calls add callbacks (S3); a held crisis comes one month later, never lost (S4) |
| K-15 figures with from and to | restored by one rounding and changes as differences (R2) |
| K-16 real dilemmas, Your call | preserved: the big crisis and the mission move are the month's calls |
| K-17 staff picks, one tap | changed on purpose: the routine is one folded stack with one tap, smaller, each item with its default (S1, D1) |
| K-22 forecast and cost on orders | extended to every answer: the cost seal with its number or "free" (C3) |
| W-4 "How much?" with numbers | answered by the cost figure on every card (C3) |
| W-6 "Your calendar is full" | preserved as a rule; shown where it bites (S5) |

## 10. Assumptions on the other designers' answers

1. **The UX designer (layout and reading)** stages the three cards and the stack, decides the size of the ask line (I assume it fits two lines at 390 wide with 90 characters) and where the background tap sits; the bank's one glance is hers to lay out. If the ask line must be shorter, the rule's 90 becomes her number.
2. **The art director (directions)** decides whether the assassination and the coup get a scene of their own; until then the covert scene is the allowed one. Advisers' portraits and leaders' silhouettes on the call card are hers. I assume the seal flight from a goal to the bank is the existing `SealFlight`, restyled by her direction.
3. **The content consultant (words)** writes the ask lines of every crisis and call, the call lines per ask (at least four and two "again" lines each, every one true to the caller's country and era: Salma's and Marcus's trust depends on it), and the reworded descriptions of the four defaults. I review them against section 4 and 2.3. The capital definition in 5.4 is a draft for her to word.
4. **The architect** confirms the hold-back of a third crisis lives in a small module beside `turn.ts` (the architecture guideline: `turn.ts` and `crises.ts` take no new responsibility), and whether `crises.ts` joins the benchmark fingerprint beside `meetings.ts` and `advisors.ts`.
5. **The lead** reconciles: if the concept test of the two directions changes the number of cards on a screen, the rules of section 2 still hold for what the engine sends.

## 11. Risks

| Risk | Where | What keeps it small |
|---|---|---|
| Fewer meetings shift the world: deputies' small penalties and attended gains change approval and relations | balance | measured in section 7; B1 runs the bands at 36 games on the seats that moved and regenerates the benchmarks |
| The random policy falls further below its (exempt) band, 12.0 to 5.3 on the bands seats | balance | it loses free meeting gains, not choices; the exemption stays and the Verify report names the wider gap |
| The call asks are the largest content job of the iteration (six asks, about 40 lines, true to every country and era) | content, B1 time | the content consultant writes them in Design; a call whose pool is empty simply does not happen (S3), so a short pool removes calls, never repeats them |
| Earned capital pushes the good policies past a ceiling (guided and callpush at most 90%, guided at the cap at most 45%) | balance | measured in 7.2: 87.8, 88.1 and 42 on the design; the lever if the build lands higher is to pay a goal only when it is still met a month later |
| Old saves in progress branch under new rules and diverge silently | `replay.ts` | the rules version on the origin and a plain refusal to branch across versions; playing on is unaffected |
| The month gets thinner, not sharper, and Dan or Ben lose variety | S2, S3 | calls that remain are all different by construction; crises are untouched; the stack keeps every capability one tap away |
| The guards that pin today's counts (two calls, a staff meeting every month, interviews on odd months) go red together | `tests/core/*meeting*`, call, repetition specs | each is rewritten to the new rule in B1 and still checks its finding (D-35), listed in B1's report |
| A bold order leads the result card in a month where a crisis was the bigger story | R1 | the crisis stays the month's first card and the paper's lead when larger; the result card is about the player's own move, which is what Leo, Noah and Olivia asked for |
| B1 grows past the architect's four hours | build | the order of commits in 8.2 lets the terms, types and defaults merge first, so B2 to B4 are not blocked by the call content |
