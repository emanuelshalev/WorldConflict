# The verify gate

Last changed 2026-12-23. Kept by the QA engineer. `npm run verify` is the game's merge gate and stays so under Genesis; its steps are defined in `devloop/instances/world-conflict/verify.config.mjs` and run by `devloop/kit/verify-runner.mjs`.

## Modes

| Command | Steps | Time on the Windows desk | Use it for |
|---|---|---|---|
| `npm run verify -- --changed` | The suites and finding guards that cover the files changed since the base, then the backend and UI lints and the balance bands | minutes | A builder's own check before handing back |
| `npm run verify -- --quick` | Registry check, tests, both lints, build | short | A merge that changes no product code, no guard and no gate step |
| `npm run verify` | Quick, plus balance bands, the gate's own servers, smoke playtest, reveal run, visual baselines, every finding guard | about 20 minutes | Every merge of product code into `dev`, and the commit the customers get |
| `npm run verify -- --full` | The default, plus the orders and world map acceptance scripts | longer | A change to orders or the map |
| `npm run verify -- --ui`, `-- --balance` | The interface steps, or the bands, alone | | Working on one area |
| `npm run verify -- --update-visual` | Rewrites the visual baselines of the system it runs on | | After an intended change to a screen (see [layout.md](layout.md)) |

The changed mode compares with `VERIFY_BASE`, `origin/dev` when it is not set. Set it to the branch you started from when that is another: `VERIFY_BASE=origin/release npm run verify -- --changed`.

## Which run a change needs

- **Product code** (`src/`, `ui/`, `data/`, `scripts/`), a guard or a gate step: the default gate on the merge result, exit code read before any push. Two branches that each pass can fail together, so each branch is checked on top of the ones merged before it.
- **Tests only**: the tests that changed, then merge (see [testing.md](testing.md)).
- **Docs only**: the repo style test.
- The commit tagged for the customers and the commit released to `main` each have a green default gate on that exact commit, recorded in Genesis (`gate world-conflict verify pass --commit <sha>`).

## One full run at a time

- One full gate per machine. Two at once starve the browser steps and animated screens then fail their baselines. Queue full gates; quick and changed runs may run beside each other.
- Never commit in a checkout while a full gate runs there.
- The gate starts its own servers on ports 8640 and 5640 with JSON saves in its run folder, so it never touches `dev.db` or `saves/`.

## Before a run on this machine

- `git update-index --assume-unchanged setup.cmd` in every checkout and worktree (the file differs only by line endings).
- Playwright's Chromium is installed (`npx playwright install chromium`).
- **Font smoothing is on.** Windows turns it off in a Remote Desktop session, and about 20 of 35 images then fail with hard-edged text. Check it before a gate and never regenerate baselines while it is off.
- Ports 8640 and 5640 are free. A gate killed from outside leaves its servers running: stop the runner and both servers by process id before the next run.
- The visual baselines are per system (Linux in `tests/visual/__screenshots__/surfaces.visual.ts/`, Windows in its `win32/` folder). The gate is trusted only on a system whose baselines are current.

## Rounds of Verify: converge, and never loop silently

These rules are Genesis's, learned on the platform, and hold for the game as they stand.

- **Plan opens with one full gate on `dev`.** A failure in older code becomes planned work, not a round of Verify.
- **Before handing back, a builder plays what it changed** in the built game as a player would, on a control seed and at the reference screen, and records what it tried and saw. QA starts from that record. Green tests are not a played screen.
- **A full round records every failure**, not only the first, each as a finding with its severity. Build fixes the critical, serious and moderate ones, each as a class at its source with one guard for the class. A minor one never holds the customers' release: it is fixed when a round of Build happens anyway, and otherwise goes to the next Plan.
- **A focused round** then checks each fix with its guard and the other places of its class. When it finds nothing critical, serious or moderate, one full round runs again.
- **The loop has a stop.** If Verify has not passed after two rounds of Build since the owner last looked at it, or two full rounds in a row find new failures, the group manager brings it to the owner before another round.
- **No gate on code still changing.** A full gate, a review or a customers' round starts only when nothing still in work will change what it looks at. On the first sign that Build must go on, the run is stopped, the return to Build is recorded, and the gate runs once in full afterwards.
- **The gate's time is a budget.** The architect reads the time of the default gate at the end of every round of Build and in Plan. A round that makes it slower says why; when it grows past what it guards, a guard is merged into a broader one or a refactor package is planned.
- **The ceiling is 25 minutes.** The default gate (`npm run verify`) is measured from its start to its summary on the Windows desk, with nothing else running. Over 25 minutes the run is read as usual (the time alone does not fail it), and the architect plans a fix in the next Plan, as the owner decided (merge guards into a broader one, run steps in parallel, or cut a refactor package) before more product work is built on a gate that slow. Today's time: 19 minutes 55 seconds (2026-12-21, `dev` at 539757d, a checkout with every install step done), of which the finding guards take 11 minutes, the visual baselines 4 minutes 45 and the reveal run 1 minute 45.
- **The ask mark.** The group manager reads the whole status in Genesis after every stage move, and asks the owner before another paid round once spend is past the ask mark.

## Reading a result

- A red gate is read step by step from `.verify/`; the failing step is reproduced alone before anything is changed.
- A failure that comes from the machine (smoothing, a port, load) is fixed at the machine and the gate run again; it is recorded as a finding when it cost a run.
- A fix made after the customers' round touches no product code: only a test, a check, a tool or a document, reproduced first and recorded as a finding.

## Change log

- 2026-12-21: the 25 minute ceiling of the default gate: what is measured, what follows over it, and today's time.
- 2026-12-21: rounds of Verify, from the audit of what the game inherits from Genesis: the full gate that opens Plan, the played hand-over, full and focused rounds, the stop of the loop, no gate on code still changing, the gate's time as a budget, the ask mark.
- 2026-12-21: first version, from the verify configuration, CLAUDE.md and the devloop's resume notes and learnings.
