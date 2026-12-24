# Balance harness on the release commit d2480ee (the game's dev, iteration 5)

Run by the engine engineer in a read-only detached worktree at d2480ee (root packages installed), through the gate lock. `scripts/simulate.ts` (npm run sim) at 36 games a seat: the bands seats (Term USA, UKR, ISR, TWN, DEU, IRN; Hormuz USA, Water War PAK, Ceasefire UKR) with smart, none, random; every flashpoint seat (21) with staff, guided, callpush, callhold, none, smart, random. Computed as tests/balance/bands.spec.ts computes them.

## The guideline's bands

| Measure | Band | d2480ee | |
|---|---|---|---|
| smart, pooled (bands seats) | 70 to 95, no seat under 65, Iran's Term exempt | 92.4; lowest Hormuz USA 83 (Iran's Term 0, exempt) | in |
| none | at most 20 every seat | max 3 (Hormuz Iran, one game); 0 on 29 of 30 seat rows | in |
| random, pooled | 15 to 45 (exempt) | 8.4 (all flashpoint seats 8.2) | out, exempt as before |
| tension | median 45 to 70; at most 20% of months at 80+ | median 56; 1.4% at 80+ | in |
| decisions (smart): Term months with a crisis pending | at least 50% | USA 52, UKR 53, ISR 51, TWN 50, DEU 49, IRN 65 | DEU 1 point under |
| decisions (smart): Flashpoint months with a crisis pending | every month | 17 seats 100; Bab al-Mandab YEM 99, Hormuz IRN 99, Hormuz ARE 97, Scarborough CHN 93 | four seats under |
| depositions | every non-election one telegraphed | 100% in all 28 seat rows with a deposition | in |
| approving everything (staff) | does not win without thought: pooled at most 30 and at least none, no seat over 60 | pooled 0.3 (none 0.1); highest seat 3 (Hormuz IRN, Water War IND); Scarborough CHN 0 | in |
| guided | 65 to 90; at the cap at most 45% of months | 87.1; 42.1% | in |
| callpush / callhold | at most 90 / at least 65 | 89.6 / 71.1 | in |
| call trap | callhold minus callpush at most 8, no seat over 25 | -18.5; no seat over 25 | in |

Note: the simulator's decisions count is months with a crisis pending after the month (scripts/simulate.ts turnsWithDecision); meetings and calls are not counted. Informative: smart on all 21 flashpoint seats pools 75.5%, lowest Quarantine USA 6, Ceasefire USA 22, Caracas USA 39 (no band on those seats).

## Real decisions, months 2 to 12 (the iteration 4 play-pass method)

Method: runs/iter-04/play-pass/calls.ts and analyze.mjs, unchanged in logic, run from a scratchpad copy (imports pointed at the worktree): every flashpoint seat, 36 seeds, 12 months, the chief policy (Accept all plus the Chief of Staff pick on every call); a month counts when at least one call is real by the guideline's definition. A second run with "leaving a crisis" taken as its free default in every month (the month's rules) gave identical figures: no crisis call in months 2 to 12 was free to leave in either run.

| Flashpoint | Seats | Iteration 4 | d2480ee |
|---|---|---|---|
| Bab al-Mandab | SAU, YEM, ARE | 59.1 | 63.6 |
| Caracas | VEN, CUB, USA | 58.6 | 61.5 |
| Ceasefire or Collapse | UKR, RUS, USA | 70.8 | 72.6 |
| Fire on the Nile | SDN, EGY | 63.0 | 71.9 |
| Hormuz Convoy | USA, IRN, ARE | 72.8 | 76.5 |
| Quarantine | TWN, CHN, USA | 74.5 | 73.7 |
| Scarborough Line | PHL, CHN | 34.6 | 38.3 |
| Water War | IND, PAK | 63.3 | 76.7 |
| Default seats | 8 | 69.7 | 71.7 |
| **Pooled** (8166 months) | 21 | **63.3** | **67.3** (target 80: out) |

Months with an engine trade 80.7 (78.1 then), with any call 87.0 (85.4). Calls failing: 2114 dominant, 1306 advisers agree and best on goals (of 10842). Chief wins 87.2 (85.4 then).

The seven flashpoint control seeds alone (one game each, chief, months 2 to 12, 77 months): 72.7% with a real decision (Ceasefire UKR 75.8 over three seeds, Caracas USA 90.9, Hormuz ARE 100, Scarborough CHN 27.3, Quarantine CHN 63.6); 79.2% with an engine trade.

Files: sim.json, calls-asis.jsonl and .analysis.txt, calls-leave-now.*, calls-control.* beside this file.
