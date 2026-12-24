# Balance harness on the release commit c6312bd (the game's dev, iteration 5, with the Flashpoint refill)

Run by the engine engineer in a read-only detached worktree at c6312bd (root packages installed), through the gate lock, exactly as on d2480ee: `scripts/simulate.ts` (npm run sim) at 36 games a seat on the bands seats (Term USA, UKR, ISR, TWN, DEU, IRN; Hormuz USA, Water War PAK, Ceasefire UKR; smart, none, random) and all 21 flashpoint seats (staff, guided, callpush, callhold, none, smart, random), computed as tests/balance/bands.spec.ts computes them; and the iteration 4 play-pass method (runs/iter-04/play-pass/calls.ts and analyze.mjs, 36 seeds on every flashpoint seat, the Chief of Staff pick on every call).

## The guideline's bands

| Measure | Band | d2480ee | c6312bd | |
|---|---|---|---|---|
| smart, pooled (bands seats) | 70 to 95, no seat under 65 (Iran's Term exempt) | 92.4, lowest Hormuz USA 83 | 92.8, lowest Hormuz USA 83 | in |
| none | at most 20 every seat | max 3 (Hormuz IRN) | max 3 (Hormuz IRN) | in |
| random, pooled | 15 to 45 (exempt) | 8.4 | 8.4 | out, exempt as before |
| tension | median 45 to 70, at most 20% at 80+ | 56, 1.4% | 56, 1.4% | in |
| decisions, Term months (smart) | at least 50% | USA 52, UKR 53, ISR 51, TWN 50, DEU 49, IRN 65 | USA 52, UKR 53, ISR 51, TWN 50, DEU 49, IRN 65 | DEU 1 point under, unchanged |
| decisions, Flashpoint months (smart) | every month | 17 seats 100; YEM (Bab al-Mandab) 99, Hormuz IRN 99, Hormuz ARE 97, Scarborough CHN 93 | 18 seats 100; Hormuz IRN 99, Hormuz ARE 97, Scarborough CHN 93 | three seats under |
| depositions telegraphed | every one | 100% (28 rows) | 100% (29 rows) | in |
| approving everything (staff) | pooled at most 30 and at least none, no seat over 60 | 0.3 (none 0.1), top seat 3 | 0.3 (none 0.1), top seat 3 | in |
| guided | 65 to 90, at most 45% of months at the cap | 87.1, 42.1% | 84.1, 26.4% | in |
| callpush / callhold | at most 90 / at least 65 | 89.6 / 71.1 | 87.2 / 67.3 | in |
| call trap | at most 8, no seat over 25 | -18.5, none over 25 | -19.9, none over 25 | in |

The simulator's decisions count is months with a crisis pending (meetings and calls not counted). Informative: smart over all 21 flashpoint seats 75.5 then, 75.4 now.

## Real decisions, months 2 to 12 (iteration 4 method), and the free-capital view

Free-capital view: each call judged again by calls.ts's own test (ported exactly: 0 of 10922 calls judged differently) with every card's capital set to 0 when the bank would overflow anyway (bank minus the dearest card at least the cap minus the refill that arrives at that month's end: 3 on d2480ee; 3 for the first six month-ends and 2 after on c6312bd).

| Flashpoint | Real, iteration 4 | Real, d2480ee | Real, c6312bd | Free-capital, d2480ee | Free-capital, c6312bd | Months at 5 or 6 capital, d2480ee / c6312bd |
|---|---|---|---|---|---|---|
| Bab al-Mandab | 59.1 | 63.6 | 64.7 | 27.2 | 39.3 | 65.6 / 44.3 |
| Caracas | 58.6 | 61.5 | 62.3 | 39.1 | 46.2 | 59.0 / 43.9 |
| Ceasefire or Collapse | 70.8 | 72.6 | 72.4 | 48.9 | 55.6 | 46.9 / 35.6 |
| Fire on the Nile | 63.0 | 71.9 | 71.8 | 50.4 | 57.3 | 70.4 / 61.1 |
| Hormuz Convoy | 72.8 | 76.5 | 76.4 | 53.7 | 66.0 | 53.2 / 38.5 |
| Quarantine | 74.5 | 73.7 | 75.2 | 31.0 | 41.3 | 64.3 / 52.6 |
| Scarborough Line | 34.6 | 38.3 | 38.3 | 16.9 | 18.9 | 80.3 / 72.7 |
| Water War | 63.3 | 76.7 | 76.9 | 59.9 | 62.0 | 42.7 / 35.2 |
| Default seats | 69.7 | 71.7 | 71.7 | | | |
| **Pooled** (8166 months) | **63.3** | **67.3** | **67.8** | **40.3** | **48.4** | **60.0 / 47.0** (at 6: 40.0 / 26.7) |

Target: a real decision in at least 80% of months 2 to 12: out on both commits. Engine trade months 80.7 then, 80.8 now; calls failing 2116 dominant and 1310 advisers agree and best on goals (of 10922). Chief wins 87.2 then, 84.3 now.

Files beside this one: sim.json, calls-asis.jsonl and calls-asis.analysis.txt, freecap.mjs; d2480ee's in ../h5.
