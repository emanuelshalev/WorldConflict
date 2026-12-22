# The verify gate

Last changed 2026-12-21. Kept by the QA engineer. `npm run verify` is the game's merge gate and stays so under Genesis; its steps are defined in `devloop/instances/world-conflict/verify.config.mjs` and run by `devloop/kit/verify-runner.mjs`.

## Modes

| Command | Steps | Time on the Windows desk | Use it for |
|---|---|---|---|
| `npm run verify -- --changed` | The suites and finding guards that cover the files changed since the base | minutes | A builder's own check before handing back |
| `npm run verify -- --quick` | Registry check, tests, both lints, build | short | A merge that changes no product code, no guard and no gate step |
| `npm run verify` | Quick, plus balance bands, the gate's own servers, smoke playtest, reveal run, visual baselines, every finding guard | about 20 minutes | Every merge of product code into `dev`, and the commit the customers get |
| `npm run verify -- --full` | The default, plus the orders and world map acceptance scripts | longer | A change to orders or the map |
| `npm run verify -- --ui`, `-- --balance` | The interface steps, or the bands, alone | | Working on one area |
| `npm run verify -- --update-visual` | Rewrites the visual baselines of the system it runs on | | After an intended change to a screen (see [layout.md](layout.md)) |

The changed mode compares with `VERIFY_BASE`. Set it to the branch you started from: `VERIFY_BASE=origin/dev npm run verify -- --changed`.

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

## Reading a result

- A red gate is read step by step from `.verify/`; the failing step is reproduced alone before anything is changed.
- A failure that comes from the machine (smoothing, a port, load) is fixed at the machine and the gate run again; it is recorded as a finding when it cost a run.
- A fix made after the customers' round touches no product code: only a test, a check, a tool or a document, reproduced first and recorded as a finding.

## Change log

- 2026-12-21: first version, from the verify configuration, CLAUDE.md and the devloop's resume notes and learnings.
