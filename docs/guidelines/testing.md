# Testing

Last changed 2026-12-21. Kept by the software architect. Genesis's general testing guideline is written for Genesis's own stack and is replaced by this one for the game; its ideas (one guard per class of problem, prove a guard, keep the suite lean) hold here too.

## Tiers

| Tier | What | Where | Runs in |
|---|---|---|---|
| Unit and engine | Rules, systems, the turn pipeline, determinism | `tests/core`, `tests/agents`, `tests/infra`, `tests/codex`, `tests/tools` | `npm test`, every verify mode |
| API | Routes on a real server object with a JSON store | `tests/api` | `npm test` |
| Parity | The interface's copy of a rule or a word equals the engine's | `tests/ui-*.spec.ts` | `npm test` |
| Timing | Budgets for a month and a session | `tests/perf` | after the main suite, on their own |
| Balance bands | A reduced harness run against the bands | `tests/balance` | the full gate, or `npm run verify -- --balance` |
| Browser | The smoke playtest, the reveal run, the visual baselines, the finding guards that drive the real interface | the verify gate's own servers | the full gate |

## Testing a deterministic simulation

- **Fix the seed and assert the result.** A test builds a world with `DataLoader.newGame` and a fixed seed, plays the months it needs and asserts exact values. Never assert "about" for a value a fixed seed decides.
- **Statistical claims belong to the harness**, not to a unit test: a win rate or a median is asserted over many seeds with a band (see [balance.md](balance.md)), never over one game.
- **Every engine rule change ships with a test** in the same commit, and a change to turn resolution runs `tests/core/determinism.spec.ts`.
- **Tests do not read the calendar, the network or a model.** A feature keyed to the date has an environment pin (`WC_DAILY_DATE`), which the gate's servers set. A test that needs an LLM answer uses a recorded or built one.
- **Assert the shape of generated text, not one day's content**, unless the seed fixes it.
- A change to scoring, objectives, costs, the chronicle, achievements, the reveal or a system makes `tests/core/benchmarks.spec.ts` fail as stale: regenerate with `npm run bench:reveal` and commit `data/benchmarks/`; never merge those files by hand.

## Guards

- **Every addressed finding has a guard before it is marked addressed**, listed in the regression registry (`devloop/instances/world-conflict/regressions.yaml`; `tests/regressions-registry.spec.ts` and the gate's registry step check the list). The finding itself is recorded in Genesis with its guard.
- **Guard the class, not the instance.** A guard written for one screen of a shared component misses the same fault on its other screens: list every place the component is mounted.
- **Prove a guard**: it fails on the code before the fix and passes after.
- **A parked guard is a blind spot.** While a broad guard is marked open until a redesign lands, keep a narrow normal guard for what must never break (the controls that end a month, the top bar).
- Browser guards find controls by role and structure, and check that a control can be pressed, not only that it is visible. A script that clicks by page copy breaks when a word changes.

## Which tests a change runs

- A change to product code: the changed-files mode while building, the full gate on the merge result (see [verify-gate.md](verify-gate.md)).
- **A change to tests only runs the tests it changed** (and those that import a changed fixture or helper) and merges on that result, with no wait for a run of everything. Tests are isolated.
- A change to docs only: `npx vitest run tests/repo-style.spec.ts`, plus `tests/ui-glossary.spec.ts` when `docs/GAMEPLAY.md` changed.

## Keeping the suite lean

- The architect reviews the tests added in each Build round: the class each one guards, its tier, whether a broader guard already covers it, and the time the gate takes.
- A browser guard costs about a hundred times a unit test. What a unit or parity test can hold is not guarded through the browser.

## Change log

- 2026-12-21: first version, from CLAUDE.md, docs/DEVELOPMENT.md, devloop/LEARNINGS.md and Genesis's testing guideline.
