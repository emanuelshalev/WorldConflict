# Branches and releases

Last changed 2026-12-21. Kept by the software architect. Genesis runs the game's iterations: it moves the stages, records the gates, the customers' rounds, the findings and the decisions. The game's repository holds the code, its tests, its gate (`npm run verify`) and these guidelines. Genesis's pull request guideline holds here too; this page is what is particular to the game.

## Branches

- **Develop on `dev`.** A builder branches off `dev` in its own worktree and its work is merged back into `dev` after the gate (see [verify-gate.md](verify-gate.md)).
- **`main` takes only what passed a Release Gate.** Nobody pushes to `main` otherwise.
- The branch the devloop used is kept as `archive/rc1-synthetic-loop` and is never built on.
- One topic per branch, a fix and its guard in the same commit, conventional commit messages, no em dash characters, never stage `setup.cmd`.
- Ask the owner before merging a pull request.

## One customer release per iteration

1. The end of Verify is the dev gate: the default verify gate is green on the exact commit, the balance harness has run on it, QA and the play pass are done.
2. That commit is tagged `iteration-N-use` on `dev`, pushed, and deployed to the dev deployment.
3. The customers use that version. After their round the product stays as they used it: no return to Build in that iteration. Only a failure outside the product that blocks the release (a test, a check, a tool, a document) is fixed, reproduced first and recorded as a finding.
4. The Release Gate decides whether `dev` goes to `main`: release when `dev` is better than `main`. A customer measure below `main`'s holds the release only when a change in the game caused it; noise, or an issue `main` has too, is input for the next Plan. A minor issue never holds a release.
5. A small fix is the next iteration with a small scope. There is no hot fix path around the gate.

The tags `iter-1` to `iter-4` are the devloop's releases and stay as they are.

## Deployments

| Deployment | Branch | Address | Port |
|---|---|---|---|
| conflict | `main` | https://conflict.ucent.ai/ | 18080 |
| conflict-dev | `dev` | https://conflict-dev.ucent.ai/ | 18081 |

OpenClaw's `main` agent holds the server access and deploys on request; the exact messages are in the iteration configuration in Genesis. A deployment names the commit it must end on, runs no tests on the server and adds no other step. Only a released `main` is ever deployed to conflict.

## What the devloop no longer does

The devloop stays in the repository as the game's history and as tools. Still used: the verify runner and its configuration, the regression registry and its guards, the smoke and reveal runs, the layout audit, the Playwright kit, the control seeds, the keep list and the customer record as they stood.

Not used any more, because Genesis does it: the loop controller (`devloop/kit/loop.mjs`), `merge.mjs` and `publish.mjs`, the push hook that asked the controller before a push of `main`, the decision ledger and journal (frozen: new decisions, findings and learnings are recorded in Genesis), the status page and the usage ledger, and `npm run quality` as the release verdict.

## Change log

- 2026-12-21: first version, when Genesis took over the game's iterations and `dev` was made from `main`.
