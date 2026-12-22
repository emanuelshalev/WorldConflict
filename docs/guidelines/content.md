# Content: facts and tone

Last changed 2026-12-21. Kept by the content consultant. For everything the player reads that claims to be about the real world: leaders, events, crises, the codex, the eras, the reveal's truth table.

## Facts

- **Accurate as of the scenario date.** A leader, a border, a flag, an alliance, a debt figure and a weapon programme are those of the scenario's month (1960, 1990, January 2025, November 2026), not today's.
- **An era is a whole world, not a relabelled 2026.** Before a crisis template, an AI move or a figure reaches an era, ask whether it could happen in that year: who was a state (`src/core/era.ts`, `eraStatus`), which bloc a country stood in, what it could build or ask for. A crisis written for 2026 is gated by era or rewritten for it.
- Era data lives in `data/scenarios/<id>.json`; leaders carry their real start date; countries that were not states get no orders, pacts or crisis roles, and are never removed as a seat without the owner's decision.
- **Hedge what is uncertain** ("reportedly"), and never state a contested claim as fact.
- **Codex entries carry sources** (required for people and events), an `asOf`, and a `valid` range so an entry is served only to games that start inside it. Run `npx vitest run tests/codex` after an edit.
- A flashpoint's `reality` rows (what really happened, shown in the reveal) carry sources. `tests/regressions/flashpoint-facts.spec.ts` guards facts customers caught wrong.
- The world scan (`npm run world:scan`, then review, then `npm run world:apply`) keeps 2026 current; a person approves every change.

## Tone

- Vivid, fair and short: a headline and one line, with depth on demand. A skimming player must get the point.
- Never glorify an atrocity, and give no side a cartoon villain's voice. A crisis offers trade-offs a serious person could argue either way.
- Debriefs teach: say what happened, why, and what the real world did.
- A name or term a news follower might not know has a codex entry at the right obscurity, so the interface can explain it in place.

## Words

- **One word per concept.** Player-facing words come from `ui/src/lib/glossary.ts`; `tests/ui-glossary.spec.ts` fails on a banned synonym in interface strings, objective labels and `docs/GAMEPLAY.md`. A new concept gets its glossary name before it gets a screen.
- Generated prose uses `possessive()` and `withArticle()` from `src/core/text.ts`.
- Never show an internal quantity under a player-facing name it does not match (`growthRate` is never shown; `realGrowth` is).
- No em dash characters, in game text as everywhere.

## Review

- The content consultant reads every new crisis, flashpoint, codex entry and era change before it merges, and a change to an era is played on that era's seats before the customers see it.
- A fact a customer or the owner catches wrong is a finding with a guard: a data check where the fact is data, a test on the rule where the engine produced it.

## Change log

- 2026-12-21: first version, from the content consultant's charter, CLAUDE.md, docs/DEVELOPMENT.md and the iteration 4 findings on 1990.
