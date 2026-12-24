# Play pass, iteration 5: "One real decision a month"

Owner: Game Designer (Rafael). Build: `dev` at d2480ee, the release commit, in a read-only worktree with its own packages. No game code changed, nothing committed. Scripts and summaries: `runs/iter-05/play-pass/` (`play5.ts`, `analyze5.mjs`, `capital5.mjs`, `analysis5.txt`; `analysis6.txt` for the rerun). After one capital round the pass was rerun, scripted, on the new release commit c6312bd: see "After the capital round". The engine engineer reruns the harness bands and the iteration 4 measure over all 21 seats separately; this pass covers the control seeds, the habits and the hand play.

## Verdict

**Fail.** The month is smaller and honest, but it still does not hold a real decision often enough, and its prices do not bite.

- Real decisions, months 2 to 12, for the player who makes the calls (the Chief of Staff pick): **68.2%** on the ten flashpoint control games, **65.5%** over 36 seeds of the same eight seats, against the 80% target. Iteration 4: 63.3% pooled over 21 seats. A small gain, 12 to 15 points short.
- A winning player still has no move: when every primary goal is on track only 43.5% of months are real, against 76.8% when a goal is behind (iteration 4: 50% and 77%).
- Capital overflows. 58.7% of months 2 to 12 start with 5 or 6 capital of a cap of 6, and the refill is 3, so a "costs 1" answer is usually free in fact. Counting capital that would be lost anyway as free, only about **28%** of months hold a real decision (35% on the control games).
- Habits: approve all, skip all and always the default never win (0%). **Always the mission card wins 94.1%** (2.27 stars), above the competent player (`smart`, 77.6%). That is a habit that wins without thought.

What the iteration did deliver, and should keep: picks only select (a chosen card reads "You chose", the others show the price difference), every slip shows its price ("If you leave it: More escorts, no strikes. Free, but approval -3, world tension +2"), a left crisis is marked, a month stages at most three cards (2.53 on average from month 2) with a stack of 2.2, and leaving is no longer better than choosing (a default carries no price and applies when left).

## Definition and method

The real-decision test is iteration 4's, unchanged, so the numbers compare (`runs/iter-04/play-pass/calls.ts`, `judge`): a call is real when (a) two available outcomes differ on goals, or on the home front by 6 or more, (b) no outcome is at least as good as every other on primary goals, bonus goals, capital, odds and home front, and the advisers do not agree on the card that is best on goals, (c) leaving is priced honestly (before the deadline month leaving is free and does nothing; from it, the default). A month counts when one call passes. A second count adds the month's staged "one more" meeting card (a leader's call that asks something), judged the same way.

`play5.ts` plays, through `DataLoader.newGame`, `TurnEngine.executeTurn`, `generateDeterministicIntents` and `buildAdvice` (the payload the API returns), the ten flashpoint control seeds of `scenarios.yaml` (codes parsed with `parseSeedCode`) and 35 more seeds on each of their eight seats: 290 games of 12 months per habit. Habits: `chief` (the Chief of Staff pick on every call, the stack approved), `staff` (approve all: the stack only, every call left on its default), `none` (always the default, no order), `pass` (skip all: nothing sent), `mission` (always the mission card: the harness's `callpush`), `callhold` (always the calm card), `smart` and `random` for reference.

By hand, at 1440x900 on the integrated build (backend and screen from the worktree), months 1 to 6 of three control seeds: Hormuz convoy as the United States (Ben's code), Scarborough Line as China (Sam's) and Fire on the Nile as Egypt (Salma's).

`capital5.mjs` re-judges each call with capital set to 0 when the bank would overflow anyway (bank minus the dearest card at least 3). It works on a compact copy of the cards without bonus goals and odds; without the overflow rule it gives 64.9% against the exact 65.5%, so it is close.

## Numbers

| Measure, months 2 to 12 | Iteration 4 | Iteration 5, control games | Iteration 5, 36 seeds of the 8 control seats |
|---|---|---|---|
| Real decision (calls), Chief's pick | 63.3% (21 seats) | 68.2% (75 of 110) | 65.5% |
| With the staged meeting card | not measured | 72.7% | 68.7% |
| Engine trade flag (docs' looser test) | 78.1% | 77.3% | 74.9% |
| Capital-aware (approximate) | not measured | 34.5% | 27.7% |
| All goals on track / a goal behind | 50% / 77% | | 43.5% / 76.8% |

Per seat (36 seeds, Chief's pick; iteration 4 where its report named the seat):

| Seat | Real months | Iteration 4 |
|---|---|---|
| Hormuz convoy, United States | 98.0% | 96% |
| Quarantine, China | 86.6% | 92% |
| Hormuz convoy, UAE | 80.3% | |
| Ceasefire or collapse, Ukraine | 74.9% | |
| Caracas after Maduro, United States | 74.2% | |
| Fire on the Nile, Egypt | 45.5% | 29% |
| Bab al-Mandab burning, UAE | 43.7% | 36% |
| Scarborough Line, China | 20.7% | 15% |

By month (36 seeds): month 1 100%, 2 100%, 3 78%, 4 77%, 5 84%, 6 63%, 7 61%, 8 48%, 9 62%, 10 57%, 11 42%, 12 48%. The month still empties after month 5. Control games by month (R real, m real only by the meeting card): Maya `RRRRRR.RmRR`, Olivia `RRRRRRRRRR.`, Ruth `RRRRRR.RRmR`, Noah `RRRRRRRRRRR`, Priya `RRRR.R.Rm.R`, Sam `R..R....R..`, Leo `RRRRR..R.R.`, Ben `RRRRRRRRRRR`, Victor `R..R.m...m.`, Salma `RRRRR....R.`.

Where the 1,099 empty months come from: 497 have no call at all, 602 have only crisis calls that fail (514 with a dominant answer, 103 where the advisers agree on the card best on goals). No empty month has a mission move that fails: when there is no move, the goals are on track. The crises that fail most: The runway, Standoff on Socotra, The ports of the south, Gold guns and Abu Dhabi, Hostages in Iran, The election date, The Nile red line, Refugees at Aswan, and every "Incident with" crisis, where the free default Condemn publicly is as good as Reinforce (1 capital, the same goal).

## Habits

| Habit | Wins | Stars | Control games won |
|---|---|---|---|
| Approve all (`staff`) | 0.0% | 0.00 | 0 of 10 |
| Skip all (`pass`) | 0.0% | 0.00 | 0 of 10 |
| Always the default (`none`) | 0.0% | 0.00 | 0 of 10 |
| **Always the mission card** (`callpush`) | **94.1%** | 2.27 | 9 of 10 |
| Always the Chief's pick (`chief`) | 94.8% | 2.27 | 10 of 10 |
| Always the calm card (`callhold`) | 73.4% | 1.64 | 7 of 10 |
| Competent player (`smart`) | 77.6% | 1.82 | 7 of 10 |
| Random (`random`) | 7.9% | 0.15 | 2 of 10 |

- Approve all, skip all and always the default do not win: holds.
- Always the mission card wins 94.1%, beating the competent player by 16.5 points and the calm card by 20.7. The calls do matter (calm loses Hormuz UAE 31% and Quarantine 39%), but the answer is the same every time: the card the game marks "For your mission". With capital at the cap its price is no price. This fails the habit rule.
- Random wins 7.9%, under the 15 to 45% band on these seats; the engine engineer's balance run covers the bands, so it is only noted here.

## Hand play, months 1 to 6

**Hormuz convoy, United States (HC-USA-BEN01).** Month 1 is a good call: hit the IRGC navy, more escorts (the default, free, approval -3), or reply through Oman. I chose Oman and the national address; the result card led with my answer ("You answered Iran quietly, through Oman"). Month 2: foreign interference, expose (1) or sweep (free), a real trade; Gaza airlift dominant. Month 3: the sanctions vote, then Khamenei calls to offer ceasefire talks, which finally gives this seat the ceasefire it never saw in iteration 4. Month 4: "Your advisers agree" on the full convoy; Khamenei calls again with the same three answers. Month 5: the North Korea incident, where the free default dominates; the only trade is a 1-capital national address while capital would be lost anyway. Month 6: the Qatari text, a hard one (accept helps the shooting stops and hurts voters; counter does the reverse), and the mission card has no backer. By the test 5 of months 2 to 6; as a player 4. Capital was lost at the cap in months 2 and 3 after spending.

**Scarborough Line, China (SL-CHN-SAM01).** Month 1: both ministers agree on Pause and express regret; the move is Court the Philippines or Hold. From month 2 nothing has stakes: an incident with Taiwan, Putin asking for support, a corruption scandal, an energy shock, the treaty test (advisers agree), a Belarus pact and the Gaza vote. Capital sat at 6 from month 3 and 2 to 3 were lost each month. By the test 0 of months 2 to 6. The seat is still decision free, as in iteration 4.

**Fire on the Nile, Egypt (FO-EGY-SALM1).** Month 1 is real (air cover for Burhan: deniable strikes, arms and advisers, or stay out). Month 2: refugees, where the free Seal the border dominates; Burhan's call ("rule out a deal with the UAE") is a fair ask. Months 3 to 6: the crisis is dominant or carries no stakes (the empty canal: Sell another coastline, both ministers; the incident with Israel; hostages in Ethiopia, special forces "Best for your mission" and free); the only trade is the national address at the cap ("3 lost: you can hold at most 6"). By the test about 4 of months 2 to 6, as a player 1.

Other things seen:
- Leader calls repeat their answers: Putin and Sharif a month apart both offer "Take their side openly, Help them quietly, Urge them to stop"; Marcos and Abiy Ahmed both open "welcomed your move: do you go further?" with the same three answers, and Abiy says it when I made no move toward Ethiopia.
- The move card is headed by a goal its orders do not touch ("The shooting stops" above National address and Court the UAE).
- Calls whose answers move a mission goal's measure (Merz: approval up or down; Marcos: the Philippines' view; the Gaza vote as China: the United States' view) show no goal tag while that goal is on track, so they read as flavour.
- "Refugees from West Bank" lacks its article.
- A crisis with only home-front stakes (the corruption scandal) is not a call, so the measure never counts it; at 6 capital it was no dilemma anyway.

## Findings recorded

1. S2, engine engineer: the real-decision target is still missed on the release (65 to 68% of months 2 to 12 against 80%), and the month empties once the goals are on track.
2. S2, engine engineer: capital piles up at the cap, so most priced answers cost nothing real (28% real with that counted).
3. S2, engine engineer: always taking the mission card wins 94%, more than the competent player's 78%.
4. S3, content consultant: Scarborough Line China, Bab al-Mandab UAE and Fire on the Nile Egypt run on authored and generic crises with one dominant answer.
5. S3, content consultant: leader calls reuse the same three answers across leaders and months.
6. S4, frontend engineer: the move card is headed by a goal its orders do not touch.
7. S4, content consultant: "Refugees from West Bank" lacks its article.

## After the capital round

Build took one capital change from this pass: a Flashpoint refills 3 capital at the end of months 1 to 6 and 2 after (837ae84), and the state band shows the engine's refill (c6312bd, the new release commit). Rerun on c6312bd, scripted only (the screen change is the band's figure): the same `play5.ts` on the ten control games and 35 more seeds of their eight seats, `analyze5.mjs`, and `capital5.mjs`, which now counts each month's own refill (3 to month 6, then 2; `flat3` reproduces the d2480ee check). Summary in `analysis6.txt`.

| Measure, months 2 to 12 | d2480ee | c6312bd |
|---|---|---|
| Real decision (calls), Chief's pick, control games | 68.2% | 68.2% |
| Same, 36 seeds of the 8 seats | 65.5% | 65.8% |
| With the staged meeting card, 36 seeds | 68.7% | 68.9% |
| Months starting with 5 or 6 capital | 58.7% | 46.4% |
| Capital-aware real decision (approximate), 36 seeds | 27.7% | 38.4% |
| Same, control games | 34.5% | 42.7% |
| All goals on track / a goal behind | 43.5% / 76.8% | 42.8% / 77.0% |
| Mean bank, months 8 to 12 | 4.9 to 5.4 | 3.8 to 4.4 |

| Habit | Wins at d2480ee | Wins at c6312bd |
|---|---|---|
| Approve all, skip all, always the default | 0% | 0% |
| Always the mission card | 94.1% | 90.7% (9 of 10 control games) |
| Chief's pick | 94.8% | 90.0% |
| Competent player (`smart`) | 77.6% | 77.2% |
| Always the calm card | 73.4% | 69.7% |
| Random | 7.9% | 9.0% |

Per seat the real-decision shares barely move (Scarborough Line China 20.7%, Bab al-Mandab UAE 45.2%, Fire on the Nile Egypt 45.5%), and the control games keep the same pattern month by month; the second half of a Flashpoint now has less spare capital, so a price is real more often (38% against 28% of months), but most empty months have no call or a dominant crisis, which capital does not change.

**Verdict after the capital round: still a fail.** Real decisions stay at 66 to 68% of months 2 to 12 against 80%, and always the mission card still wins 90.7% against the competent player's 77.2% (13.5 points ahead, from 16.5). The capital finding is improved but not closed (46% of months still start at 5 or 6). No new problem was found. The lead's decision sends the known problems to the customers in this iteration, with the next Plan taking them first: the real decision target, the mission card habit, the weak seats and the repeated leader calls.

## For the next iteration (designer's proposals)

- Make capital scarce where it matters: a lower cap or a smaller refill in Flashpoints, or capital that buys something a winning player wants (the bonus goal, a "secure the lead" order with a named risk), so 1 capital is a real price.
- When every primary goal is on track, the month offers the bonus goal or a risk to a kept goal; authored crises on the three weak seats carry stakes for goals already met.
- Give the calm card a reason to win sometimes: a mission card that buys its goal with a named later cost (a follow-up, a relation, tension), so "always the mission card" stops being a rule.
