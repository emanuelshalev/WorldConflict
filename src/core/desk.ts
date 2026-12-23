/**
 * The desk holds two crises at most (the month's rules S4). At the end of a month, when more than
 * two crises would be on next month's desk, the lowest by the order of the month's sequence
 * (advisors.ts crisisOrder) waits one month: it goes into director.held as it was built, and the
 * director puts it back first next month with its turn and deadline moved by one. It is not
 * rebuilt, so it draws nothing a second time, and its headline effects applied when it was raised.
 * A telegraphed threat to the player's office never waits (every non-election deposition is
 * telegraphed first), and a crisis waits at most once. No draws: the order is pure. The order
 * comes from the caller (turn.ts passes advisors.ts crisisOrder), so this module imports no
 * advisor and the director (crises.ts) can call putBack.
 */

import type { PendingDecision, WorldState } from "./types.js";

/** Telegraphed threats to the player's office: they lead the month and never wait (S4). */
export const TELEGRAPHS = new Set(["coup_plot", "streets_boiling", "ouster_vote"]);

/** The crises a desk holds before the lowest waits a month. */
export const DESK_CRISES = 2;

/** The director's mark that a crisis has waited once (director.lastUsed). */
const heldKey = (d: PendingDecision) => `desk:held:${d.id}`;

/** Whether this crisis may wait a month: not a telegraph, and it has not waited before. */
export function mayWait(world: WorldState, d: PendingDecision): boolean {
  return !TELEGRAPHS.has(d.templateId) && world.director.lastUsed[heldKey(d)] === undefined;
}

/**
 * End of the month: hold back the lowest crises that may wait, until two are left or none may.
 * `order` is next month's desk in the order of the month's sequence, first to last.
 */
export function holdBack(
  world: WorldState,
  order: (desk: PendingDecision[]) => PendingDecision[],
): PendingDecision[] {
  const desk = world.pendingDecisions;
  if (desk.length <= DESK_CRISES) return [];
  const ranked = order(desk);
  const held: PendingDecision[] = [];
  for (let i = ranked.length - 1; i >= 0 && desk.length - held.length > DESK_CRISES; i--)
    if (mayWait(world, ranked[i])) held.push(ranked[i]);
  if (held.length === 0) return [];
  const ids = new Set(held.map((d) => d.id));
  world.pendingDecisions = desk.filter((d) => !ids.has(d.id));
  for (const d of held) world.director.lastUsed[heldKey(d)] = world.turn;
  world.director.held = [...(world.director.held ?? []), ...held];
  return held;
}

/** Start of the next month (the director's first step): the held crises come back, a month on. */
export function putBack(world: WorldState): PendingDecision[] {
  const back = (world.director.held ?? []).map((d) => ({
    ...d,
    turn: d.turn + 1,
    deadlineTurn: d.deadlineTurn + 1,
  }));
  world.director.held = [];
  return back;
}
