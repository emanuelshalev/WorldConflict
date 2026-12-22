# Architecture and determinism

Last changed 2026-12-21. Kept by the software architect. Module by module detail is in [docs/ARCHITECTURE.md](../ARCHITECTURE.md); this page is the rules a change must keep.

## Determinism

- **Same seed and same actions give the same world.** The engine (`src/core/`) uses no `Math.random()`, no wall-clock time and no I/O. All randomness goes through `SeededRandom` (`src/core/seed.ts`); a month's seed is `combineSeed(worldSeed, turn)`.
- `tests/core/determinism.spec.ts` plays 24 months twice and compares. Run it after any change to turn resolution.
- A new source of randomness draws from the month's seeded generator in a fixed order. Iterating a `Set`, a `Map` or object keys whose order depends on insertion history is a source of drift: sort first.
- Whatever `/turn` changes in the world besides `executeTurn` goes through `recordMonth` in `replay.ts`, or a replayed branch stops matching its source (`tests/api/seats-replay.spec.ts`).
- `DataLoader.newGame()` returns a deep copy. Game state never shares an object with the loader's cached profiles or scenarios.
- The codex is not state: it never enters `WorldState`, a save or a seed.

## Layers

- `src/core/`: the pure simulation. It imports nothing from `agents`, `api` or `infra`.
- `src/agents/`: who decides for a country. **LLMs propose, the engine decides**: an LLM answer is a `CountryIntent` that passes `parseDecision`, and any failure falls back to `PersonalityAI`, so a game never depends on a model being reachable.
- `src/api/`: stateless Fastify routes; each request loads the game from the store.
- `src/infra/`: saves (SQLite through Prisma, or JSON files) and benchmarks. World state is validated with `WorldStateSchema` on write and on load.
- `ui/`: the React client, its own package and toolchain.

## Information model

- The player sees foreign countries only through `beliefs` and the belief-filtered `playerView`. Foreign ground truth leaves the server only through `publicWorldState()`, and in full only in the reveal after the game is over.
- A helper that advises the player (staff, advisor, coach) reads the player's beliefs, never the true state.

## One source for each fact

- **Domain types live in `src/core/types.ts`** as Zod schemas. The interface keeps its own copy in `ui/src/store/gameStore.ts`: a change to a backend schema changes both in the same commit, until the copy is generated.
- **One outcome vocabulary**: every order, decision and foreign move in the report carries a `status` and a `reason` from `src/core/status.ts`. The interface renders it through `ui/src/lib/outcome.ts` and never infers an outcome from the numbers. A cost is not a failure.
- **One availability model**: whether an order can be given is decided in `src/core/availability.ts` and mirrored for the unsent month in `ui/src/lib/availability.ts`. The menu, the preview and Execute all use it, so a card never offers what Execute refuses.
- **One word per concept**: player-facing words come from `ui/src/lib/glossary.ts` (see [content.md](content.md)).
- Order vocabulary and costs: `src/core/orders.ts` and `src/core/costs.ts`, with the interface's registry held equal by `tests/ui-orders-parity.spec.ts`.

## Size and shape

- Prefer the simplest design that works. A new mechanic is a subsystem in `src/core/systems/` or a module beside `turn.ts`, called from one phase of the pipeline; `turn.ts` and `crises.ts` take no new responsibility.
- A rule the player can run into returns a machine-readable reason code and text, so the interface can show it and point at the cause.
- Never remove a capability or a seat without the owner's decision: improve it, surface it or make it optional.
- Docs follow the code: a package is done when the docs it changes (GAMEPLAY, API, ARCHITECTURE, CLAUDE.md) say what the code now does.

## Change log

- 2026-12-21: first version, from CLAUDE.md, docs/ARCHITECTURE.md and docs/DEVELOPMENT.md (the invariants).
