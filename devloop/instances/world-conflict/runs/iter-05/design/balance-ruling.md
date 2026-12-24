# Iteration 5: balance ruling on the engine package

The engine package (B1, as merged on dev) left three bands out at 36 games: Scarborough Line as China won by doing nothing (none 89%, staff 100%), `callpush` at 90.9% against its 90 ceiling, and guided play at the capital cap in 45.2% of months against 45%. The engine engineer had already added "a goal pays only when still met a month later" and moved the control guard from 30 to 37 of 84 months. This ruling says what changes, why, and what it measured. The engine engineer applies section 2 as written; every number in section 3 was measured on the merged engine code with exactly these changes (as switches in a throwaway worktree), at 36 games, through the bands spec itself.

## 0. The ruling on one page

| # | Change | Where | Brings in |
|---|---|---|---|
| 1 | The dredgers crisis defaults to "survey" (the dredgers keep working), not "pause" | `data/flashpoints/scarborough-line.json` | Scarborough China: none 89% to 0%, staff 100% to 0% |
| 2 | The score goal never pays (unless it is the mission's only earning goal) | `costs.ts` `earningGoals` | months at the cap |
| 3 | A goal pays when still met two month-ends after it was won (was one) | `costs.ts`, `turn.ts`, `types.ts`, `objectives.ts` | months at the cap, `callpush` |
| 4 | Saying no to a caller costs twice as much with him (11 answers; the deputy stays -1) | `src/core/callPools.ts`, design `call-pools.json` | `callpush` |
| 5 | The control guard goes back to 30 of 84: the move to 37 does not stand | `tests/core/your-call.spec.ts` | (guard) |

Result, 36 games, bands spec: all 8 band tests pass. `callpush` 89.5%, guided at the cap 42.1%, Scarborough China none 0% and staff 0%, every other band in (section 3). Control seeds: guided at the cap in 26 of 84 months.

## 1. Why each band was out

### 1.1 Scarborough China: the pause default, not the snubs

The stated cause was fewer call snubs keeping Manila's relations up. The months say otherwise. China's goal is relations with the Philippines at -62 or better at the end. Traced month by month under `none` (2 games each, the same on every game):

| Month-end | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | Goal |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B1 as merged | -65 | -56 | | | | | | | | | | | -58 | met: none wins |
| Before B1 | -65 | | | | | | | | | | | | -66 | missed |
| With change 1 | -65 | -69 | -68 | -67 | -65 | -64 | -63 | -62 | -61 | -72 | -71 | -70 | -69 | missed |

Between them the relation drifts up about a point a month and the runway's completion in month 9 costs 12. The jump in month 1 is the turn-0 crisis "Chinese dredgers in the lagoon": its default was "pause" (approval -6, legitimacy -3, Philippines +8, tension -5). Before B1 a crisis left open passed with no effect, so the +8 never happened. Decision 4.2 (Execute sends every card's default) made it live: doing nothing now handed China eight points of Manila's goodwill, enough to sit above -62 all game. `staff` took the same default and ended near -52. Snubs before B1 totalled about -1.5 a game, too small to explain a 9-point swing.

"Pause" is a concession a leader must choose: the crisis text says the dredgers are already in the lagoon, so a desk left alone means they keep working, which is "survey" (approval +2, Philippines -5, United States -3, tension +3). With it, China ends near -69 doing nothing and loses.

### 1.2 `callpush` and the cap: earned capital at four seats

| | `callpush` | guided | guided at the cap |
|---|---|---|---|
| Before B1 (dev before the merge) | 85.9 | 85.2 | 31.9 |
| B1 with change 1 | 90.9 | 88.9 | 45.0 |
| B1 with change 1 and no goal pay at all | 88.9 | 88.0 | 37.6 |

Goal pay is 2 of the 5 points `callpush` gained and 7 of the 13 points of months at the cap. The rise sits at four seats (`callpush`, before B1 to B1): Ceasefire United States 56 to 92, Quarantine United States 47 to 72, Bab al-Mandab Saudi Arabia 36 to 61, Hormuz Emirates 78 to 92. At Ceasefire United States goal pay alone is the cause: without it `callpush` falls back to 69. That seat has five primary goals and always-push collects 2.8 payments a game (guided averages about 1.6 over all seats): Germany at 60 (paid in months 3 to 5), the war's end, approval (paid in months 7 to 12). Each early +1 buys one more mission order on a seat that is almost never at the cap (8% of months). At the other three seats goal pay changes nothing; their rise comes from the rest of the package and is not this ruling's to undo (section 5).

## 2. The changes, as exact edits

### 2.1 Change 1: the dredgers default (content data)

`data/flashpoints/scarborough-line.json`, China's turn-0 crisis `cn_scarborough_dredgers` (the only `"pause"` default in the file):

```diff
-        "defaultOptionId": "pause",
+        "defaultOptionId": "survey",
```

No text changes: "survey" already reads as the dredgers carrying on. The rule behind it, for the content consultant and for D1 of the month's rules: a default is what happens when the desk is left alone, the status quo; never a concession or a gain the player did not choose. Under decision 4.2 every default is live, so a default that gives ground is a free move for a passive player.

### 2.2 Change 2: the score goal does not pay

`src/core/costs.ts`, `earningGoals`:

```diff
 /**
  * The goals that earn, as indexes in objectiveStatus order: the primary goals, or the bonus goals
- * where the mission has no primary one (an electoral Term, a Flashpoint's "Weather the storm").
+ * where the mission has no primary one (an electoral Term, a Flashpoint's "Weather the storm"),
+ * except the score goal: the score is the result itself, not a result you work for (balance
+ * ruling 2.2). A mission whose only earning goals are score goals keeps them.
  */
 export function earningGoals(world: WorldState): number[] {
   const o = world.objective;
   if (!o) return [];
   const p = o.primary.length;
   const n = p > 0 ? p : o.bonus.length;
-  return Array.from({ length: n }, (_, i) => (p > 0 ? i : p + i));
+  const all = Array.from({ length: n }, (_, i) => (p > 0 ? i : p + i));
+  const conds = [...o.primary, ...o.bonus];
+  const paying = all.filter((i) => conds[i]?.kind !== "SCORE_PAR");
+  return paying.length > 0 ? paying : all;
 }
```

`objectiveStatus` reads `earningGoals`, so the score goal stops wearing "+1 ◆" on the mission sheet and the bank's "goals still pay" count drops it, with no other edit.

### 2.3 Change 3: two month-ends

`src/core/types.ts`, the director:

```diff
-  // The goals won last month (unmet at its start, met at its end): each pays its +1 if still met
-  // at the end of this month (costs.ts earnedCapital); optional, none on an older save
+  // The goals won last month (unmet at its start, met at its end): each moves to goalsHeld if
+  // still met at the end of this month (turn.ts); optional, none on an older save
   goalsWon: z.array(z.number()).optional(),
+  // The goals won the month before last and still met at last month's end: each pays its +1 if
+  // still met at the end of this month (costs.ts earnedCapital); optional, none on an older save
+  goalsHeld: z.array(z.number()).optional(),
```

`src/core/costs.ts`:

```diff
 /**
- * Capital earned by results (the month's rules C2): +1 for each goal still met a month after it was won, once
- * per goal, with next month's income and under the cap. It cannot loop: there are as many
- * payments as goals, and nothing pays for a level of approval, stability or relations.
+ * Capital earned by results (the month's rules C2): +1 for each goal still met two month-ends after
+ * it was won, once per goal, with next month's income and under the cap. It cannot loop: there are
+ * as many payments as goals, and nothing pays for a level of approval, stability or relations.
  */
```

```diff
 /**
- * The goals that pay this month: a goal pays when it is still met a month after it was won
- * (design month rules 7.2, the lever for the guided and mission-card ceilings: a goal met for one
- * month-end and lost again pays nothing). `director.goalsWon` holds last month's wins; a goal
- * lost before the next month-end can be won again.
+ * The goals that pay this month: a goal pays when it is still met two month-ends after the one it
+ * was won at (balance ruling 2.3, the lever for the guided and mission-card ceilings: a goal held
+ * one or two month-ends and lost again pays nothing). `director.goalsHeld` holds the goals won the
+ * month before last and still met at last month's end; a goal lost before it pays can be won again.
  */
 export function earnedCapital(
   world: WorldState,
   statusAtEnd: ConditionStatus[],
 ): Array<{ goal: number; label: string; amount: number }> {
   const paid = new Set(world.director.goalsPaid ?? []);
-  return (world.director.goalsWon ?? [])
+  return (world.director.goalsHeld ?? [])
     .filter((i) => !paid.has(i) && statusAtEnd[i]?.met === true)
```

`src/core/turn.ts`, the month's capital:

```diff
-      // Next month's capital: the income, +1 for each goal still met a month after it was won,
-      // up to the cap (what is over is lost). The report says where the month's capital went.
+      // Next month's capital: the income, +1 for each goal still met two month-ends after it was
+      // won, up to the cap (what is over is lost). The report says where the month's capital went.
       const income = politicalCapitalIncome(world, player);
       const statusAtEnd = objectiveStatus(world);
       const earned = earnedCapital(world, statusAtEnd);
       for (const e of earned) world.director.goalsPaid.push(e.goal);
+      // Last month's wins still met wait one more month-end; this month's wins start waiting
+      world.director.goalsHeld = (world.director.goalsWon ?? []).filter(
+        (i) => statusAtEnd[i]?.met === true && !world.director.goalsPaid.includes(i),
+      );
       world.director.goalsWon = goalsWon(world, metAtStart, statusAtEnd);
```

`src/core/objectives.ts`, the "+1 ◆" flag (a goal waiting in either list still shows it):

```diff
-  const won = new Set(world.director.goalsWon ?? []);
+  const won = new Set([...(world.director.goalsWon ?? []), ...(world.director.goalsHeld ?? [])]);
```

and the two comments: line 38 "still met a month later" becomes "still met two months later"; line 231 "(or holding it a month after it was won)" becomes "(or holding it two month-ends after it was won)".

`ui/src/store/gameStore.ts` line 585, the director type: add `goalsHeld?: number[];` after `goalsWon?: number[];`.

An older save in the middle of a game has `goalsWon` and no `goalsHeld`: its next month pays nothing and moves the wins up, so a pending payment arrives one month later. Nothing breaks and no migration is needed.

### 2.4 Change 4: the snub on a call

`src/core/callPools.ts`, the value of `"relations:@caller"` on these answers (the deputy in `meetings.ts` stays -1):

| Line | Call | Answer | From | To |
|---|---|---|---|---|
| 74 | terms | Demand they stop first (`firm`) | -4 | -8 |
| 85 | terms | Hang up (`hangup`) | -6 | -12 |
| 206 | side | Urge them to stop (`restraint`) | -3 | -6 |
| 279 | About your move, strike | Stand by the strike (`stand`) | -3 | -6 |
| 355 | About your move, border | `stand` | -3 | -6 |
| 441 | About your move, pressed | `stand` | -3 | -6 |
| 543 | About your move, courted | Ask a favour in return (`favour`) | -2 | -4 |
| 625 | rival | Say it is your business (`yours`) | -3 | -6 |
| 707 | zone | Stay out of it (`out`) | -1 | -2 |
| 775 | trade | Hold out for better terms (`bargain`) | -1 | -2 |
| 786 | trade | Politely decline (`decline`) | -2 | -4 |

The same eleven values in `devloop/instances/world-conflict/runs/iter-05/design/call-pools.json` (lines 47, 55, 104, 136, 176, 217, 274, 318, 360, 394, 402), so the design data and the build agree; line 24 (the deputy) stays -1. No ask or answer text moves, so the call tests (`tests/core/facts-code.spec.ts`, `tests/ui/kinds.spec.ts`) need no change; `tests/fixtures/atlas-month.json` is a recorded month read for its keys and stays as it is.

### 2.5 The words

| File | From | To |
|---|---|---|
| `CLAUDE.md` line 71 | "still met at the end of the month after the one it was won in, once per goal (`earnedCapital` in `costs.ts`, `director.goalsWon`, `director.goalsPaid`, `report.capital`)" | "still met at the end of each of the two months after the one it was won in, once per goal; the score goal pays only where it is the mission's only earning goal (`earnedCapital` in `costs.ts`, `director.goalsWon`, `director.goalsHeld`, `director.goalsPaid`, `report.capital`)" |
| `docs/GAMEPLAY.md` line 102 | "a goal of your mission that you meet and still meet a month later pays ◆ +1" | "a goal of your mission that you meet and still meet two months later pays ◆ +1 (the score is the result, so it does not pay)" |
| `docs/ARCHITECTURE.md` line 186 | "still met a month after it was won, once per goal (`director.goalsWon` holds last month's wins, `director.goalsPaid` the paid ones)" | "still met two month-ends after it was won, once per goal, the score goal aside (`director.goalsWon` holds last month's wins, `director.goalsHeld` the wins of the month before still met, `director.goalsPaid` the paid ones)" |
| `ui/src/lib/glossary.ts` lines 27 and 30 | "a goal met and still met a month later"; "+1 for each goal you meet and still meet a month later" | "a goal met and still met two months later"; "+1 for each goal you meet and still meet two months later" |
| `tests/ui-glossary.spec.ts` line 214 | `"+1 for each goal you meet and still meet a month later"` | `"+1 for each goal you meet and still meet two months later"` |

The UX designer may shorten the glossary line; the rule it states is fixed here.

### 2.6 The tests

- `tests/core/capital-earned.spec.ts`: the describe at line 40 reads "a goal pays once, when still met two month-ends after it was won". The tests that set `w.director.goalsWon` before calling `earnedCapital` (lines 46 to 63) set `w.director.goalsHeld` instead, and line 46's title reads "a win pays only if the goal is still met at the next two month-ends". Line 69's comment reads "pays if held two months". The pays-flag test (line 98) adds a goal in `goalsHeld` that wears `pays`. The played test (line 132) expects each payment in `m.before.director.goalsHeld` and reads "a goal won two months before and met at both month-ends since". Two new tests: a primary `SCORE_PAR` goal is not in `earningGoals` while another primary goal is, and is when it is the only one; a goal won, met at the next month-end and lost at the one after pays nothing.
- `tests/core/your-call.spec.ts` line 517 to 528: the guard back to 30, its title "at most 30 of 84" and its comment: "The month's rules band (month-rules 7.2): guided at the cap in at most 45% of months on every seat; on the control seeds 30 of 84 (36%), the early warning under the band (balance ruling 5)".
- `tests/balance/bands.spec.ts` line 15, the header: "guided cap <= 30 of 84 months".

### 2.7 Benchmarks

`costs.ts` and the call pools are fingerprinted: regenerate with `npm run bench:reveal` after the edits, never by hand.

## 3. Measured

36 games a seat, the bands spec (`BALANCE_GAMES=36`, `vitest.balance.config.ts`), on the merged engine code. Each column adds to the one before it, except the last, which is a variant not taken.

| Band | Limit | B1 as merged | + change 1 | + changes 2, 3 | **+ change 4 (the ruling)** | changes 1 and 2, level goals (approval, stability) off pay too, one month-end (no change 3) |
|---|---|---|---|---|---|---|
| smart pooled | 70 to 95 | 91.4 | 91.4 | 91.4 | **90.3** | 91.4 |
| tension median | 45 to 70 | 56 | 56 | 56 | **56** | 56 |
| staff pooled | at most 30, at least none | 5.0 | 0.3 | 0.3 | **0.3** | 0.3 |
| staff Scarborough China | at most 60 | 100 | 0 | 0 | **0** | 0 |
| guided pooled | 65 to 90 | 88.9 | 88.9 | 87.9 | **86.8** | 88.6 |
| guided at the cap | at most 45 | 45.2 | 45.0 | 43.1 | **42.1** | 41.2 |
| callhold pooled | at least 65 | 72.6 | 72.6 | 72.0 | **70.6** | 72.7 |
| callpush pooled | at most 90 | 90.9 | 90.9 | 90.3 | **89.5** | 90.6 |
| call trap (callhold minus callpush) | at most 8 | -18.3 | -18.3 | -18.3 | **-18.9** | -17.9 |
| real decisions a month | at least 1.0 | 1.26 | 1.27 | 1.27 | **1.26** | 1.27 |
| random pooled | 15 to 45 (exempt) | 8.4 | 8.4 | 9.8 | **8.4** | 9.5 |
| band tests failing | | 3 | 2 | 1 | **0** | 1 |

Every seat floor holds under the ruling: smart's lowest seat 69% (Water War Pakistan; Iran's Term exempt at 0), none 0% on every seat, staff at most 3% on any seat, no call-trap seat over 25.

Scarborough Line, 36 games, under the ruling:

| Seat | none | staff | guided | smart | callpush | callhold |
|---|---|---|---|---|---|---|
| China | 0 | 0 | 100 | 100 | 100 | 100 |
| Philippines | 0 | 0 | 100 | 100 | 100 | 100 |

China wins only by playing; median scores 118 to 119 for every playing policy.

Control seeds (`tests/fixtures/control.ts`, 7 flashpoint seats, 84 months): guided at the cap in 32 of 84 months with change 1 alone, 30 with changes 1 to 3, **26 under the ruling**; staff wins 0 of 7.

## 4. Why it keeps the design's feel

- **The default is the status quo.** Change 1 does not make Scarborough harder for a player who plays: every playing policy still wins 100%. It takes away a gift the passive player never chose. The rule in 2.1 is D1's missing sentence, needed now that every default is live.
- **Capital is still earned by results, and still visible.** Every goal you work for still pays +1 with its seal flight and its "+1 ◆" on the sheet. Two changes only: the payment waits one more month-end, so a goal that wobbles over its line for a month and falls back pays nothing (these were the payments that rewarded always-push most: a push tips a goal over, one month holds it by luck); and the score, which is the result itself, no longer pays the player who is already winning. The design's own measure (month rules 7.2, note 2) was "goal pay is neutral on wins and visible in capital"; this brings it back to that.
- **A call means what it says.** The call pools gave a yes +4 or +5 with the caller and a no -1 to -4 (hanging up -6), so saying no to a leader to his face cost less than the courtesy of agreeing earned. A no now costs about what a yes earns: the choice on a call is a real trade with that leader, which is what S3 asked for (a leader calls to ask for something of his own). The deputy stays at -1: it is the free default, and not coming to the phone is a lesser slight than refusing him. No ask, answer text or line changes.
- **No band moved, no income or cap or price moved.** Income, the cap of 6, the opening bank, the mission side's price and every band limit are as they were.

## 5. The guard: the move to 37 does not stand

The control guard (guided at the cap in at most 30 of 84 control months) is the fast early warning for the 45% band: it runs in every `npm run verify`, while the band runs only at 36 games. It was set below the band on purpose, so that drift shows before the band breaks. Moving it to 37 (44%) made it the band's own share and removed the warning. It was also more slack than the code needed: the merged package with change 1 sits at 32. Under the ruling the count is 26, so the guard goes back to 30 with 4 months to spare.

## 6. What the ruling leaves

- `callpush` passes by 0.5 points, about 4 games in 756. Its excess over guided sits at a few seats: Ceasefire United States (81 under the ruling, 56 before B1), Quarantine United States (69, 47 before), Bab al-Mandab Saudi Arabia (61, 36 before), Hormuz Emirates (97). At the last three goal pay is not the cause. The harness's always-push takes every move card the bank allows (up to three orders), where guided takes the Chief of Staff's one: the price of the mission move is the next place to look, in the next iteration's Plan, with the move card's design. Not changed here.
- `callpush` minus `callhold` is 18.9 points against its informative target of 15: pushing still pays more than holding, as before B1 (14.8 then).
- `random` stays under its exempt band (8.4%), as before.

## 7. Levers measured and not taken (36 games unless said)

| Lever | callpush | guided at the cap | Why not |
|---|---|---|---|
| No goal pay at all | 88.9 | 37.6 | removes the month's rules C2, the customers' "a way to earn" |
| Mission side's price 2 (12 games, with changes 1 to 3; there 89.0 and 43.7 without it) | 80.1 | 33.2 (guided 72.6) | overshoots by ten points; every call gets dearer |
| Opening bank 2 | 89.8 | 37.9 | passes alone but by 0.2, and moves every mode's opening and the schema default older saves load with |
| At most two goals pay a game | 90.9 | 44.7 | no effect: the first two payments are the ones that matter |
| Approval and level goals off pay too | 90.6 | 41.2 | approval goals are the iconic ones; no effect on callpush |
| No pay in the last two months (4 games; 45.9 without it) | | 45.5 | no effect |
| Two move cards, not three (12 games, as above) | 89.3 | 43.7 | no effect |
| Staff odds floor 50, not 35 (12 games, as above) | 89.3 | 43.3 | costs guided 2.4 points, nothing on callpush |
| Goals tested unrounded (12 games, as above) | 89.0 | 43.5 | no effect |
