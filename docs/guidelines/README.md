# Development guidelines for World Conflict

How the team builds, tests and releases the game. Read these before you build or review; the software architect keeps them and enforces them in every design review. Genesis runs the game's iterations (stages, gates, customer rounds, findings); the list in force is the project's `guidelines` configuration there (`npm run genesis -- guidelines world-conflict`, run from the Genesis repository), which adds Genesis's general guidelines (regression guards, naming, pull requests, briefs) to the ones below.

| Guideline | What it covers | Kept by |
|---|---|---|
| [Architecture and determinism](architecture.md) | The layers, the determinism invariant, the information model, the two copies of the types, one vocabulary, one availability model | Software architect |
| [Testing](testing.md) | Tests for a deterministic simulation, the parity tests between engine and interface, finding guards and their registry, what not to read in a test | Software architect |
| [The verify gate](verify-gate.md) | `npm run verify` and its quick, changed and full modes, which one a change needs, one full run at a time, the machine checks before a run, the rounds of Verify and the stop of their loop | QA engineer |
| [Balance and the harness](balance.md) | The bands, the harness, real decisions per month, the play pass, benchmarks, numbers with every balance change | Game designer |
| [Content: facts and tone](content.md) | Facts as of the scenario date, the eras, the codex and its sources, tone, the glossary | Content consultant |
| [Layout and visual baselines](layout.md) | The reference screen, the layout audit, the visual baselines, the design review of a built screen | UX designer |
| [Branches and releases](releases.md) | The `dev` branch, the customer tag, the two deployments, what Genesis records and what the retired devloop controller no longer does | Software architect |
| [UI references](ui-references.md) | The three directions for the look and feel, the patterns to take first, and how to measure fun and clarity in a customers' round | UX designer |
| [Resources](resources.md) | Which outside ideas, tools and data to use for what, and the rule for reviewing, recreating or adopting one | Software architect |

Rules that hold everywhere: the game's [CLAUDE.md](../../CLAUDE.md) (read it first), no em dash characters, conventional commits, never stage `setup.cmd`, never remove a capability without the owner's decision.

A change to a guideline goes through the role that keeps it; a new one is proposed to the software architect with the reason (a finding or a note in Genesis).

## Change log

- 2026-12-21: first version, written when Genesis took over the game's iterations, from CLAUDE.md, docs/ARCHITECTURE.md, docs/DEVELOPMENT.md and the devloop (HOW_WE_WORK.md, LEARNINGS.md, the team charters, the layout audit method, the verify configuration).
