# Balance and the harness

Last changed 2026-12-21. Kept by the game designer; the engine engineer runs the harness, QA records the result. The numbers are the game's own targets from CLAUDE.md and docs/DEVELOPMENT.md; changing a band is a decision, recorded in Genesis with its evidence.

## The harness

`npm run sim` (`scripts/simulate.ts`) plays whole games with no interface and prints one line per policy and country:

```bash
npm run sim -- --mode TERM --scenario 2026 --countries USA,UKR --games 12 --policy smart,none
npm run sim -- --flashpoint <id> --scenario 2026 --countries A,B --policy smart,none,random
```

Policies: `none` (never acts), `random`, `smart` (a competent player), `hawk`, `propaganda`, `ai`, `staff` (approve everything the staff proposes) and `staffswitch`. Use `--games 36` near the edge of a band.

## The bands

| Measure | Band |
|---|---|
| `smart` wins, pooled | 70 to 95%, no seat below 65% (Iran's Term is exempt; exemptions live in `tests/balance/exemptions.json` with their reason) |
| `none` wins | at most 20% |
| `random` wins | 15 to 45% |
| Global tension | median 45 to 70, at most 20% of months at 80 or more |
| Decisions | at least one in half of Term months and in every Flashpoint month |
| Depositions | every one that is not an election is telegraphed first |
| Real decisions | a real decision in at least 80% of months 2 to 12 on the flashpoint control seeds |
| Approving everything | the `staff` policy alone does not win without thought |

`tests/balance/bands.spec.ts` asserts a reduced run against the bands in the full verify gate (`npm run verify -- --balance` alone).

## A real decision

A month holds a real decision when at least one call has two available outcomes that differ in what matters (goals, or the home front by 6 or more), no outcome is at least as good as every other, and leaving the call is priced honestly. A month of seven things to click and one real call is the game's largest open problem; count real decisions, not calls.

## Rules

- **Every balance change ships with harness numbers** for the seats it touches, before and after, in the commit message or the package's record. "It felt better" is not evidence.
- **Adding a source of tension, approval or capital** is checked against the band it moves before the merge.
- **The harness runs on the release commit.** In Verify the bands and the real decisions measure are run on the commit the customers will get and recorded in Genesis (`gate world-conflict balance pass|fail --commit <sha>`); a measure taken on an earlier commit counts as not measured.
- **The play pass**: before the customers' round the game designer plays the control seeds as a player on the integrated build, counts real decisions per month, and checks that no single habit (approve all, skip all, always the mission card) wins. Its findings are recorded like QA's and can hold the round (`gate world-conflict play-pass pass|fail`).
- **Control seeds stay fixed** across iterations (`devloop/instances/world-conflict/scenarios/scenarios.yaml`), so one iteration is compared with the next on the same games.
- A pooled number is stable where a single seat's is not: act on a seat only when it stays outside its band at 36 games.
- A change to scoring or objectives makes the reveal benchmarks stale: `npm run bench:reveal`, commit `data/benchmarks/`.

## Change log

- 2026-12-21: first version, from CLAUDE.md, docs/DEVELOPMENT.md, the game designer's charter and the iteration 4 play pass.
