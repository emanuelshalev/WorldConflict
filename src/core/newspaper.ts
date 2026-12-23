import { sharesLandBorder } from "./geography.js";
import type { SeededRandom } from "./seed.js";
import type { GovernmentChange } from "./systems/government.js";
import type { WarMonthSummary } from "./systems/military.js";
import { possessive } from "./text.js";
import type { GameEvent, NewspaperEntry, WorldState } from "./types.js";

/**
 * Turns the month's happenings into front-page copy. The newspaper is the
 * player's primary window on the world: written with drama, names, and
 * consequence, like the original game's News Phase.
 */

const WAR_VERBS_ADVANCE = [
  "smashes through defenses",
  "makes sweeping gains",
  "advances on all fronts",
  "breaks the stalemate",
];
const WAR_VERBS_STALL = [
  "grinds to a halt",
  "bogs down in attrition",
  "trades trenches at terrible cost",
  "bleeds for every mile",
];

const AIR_VERBS_ADVANCE = [
  "gains the upper hand in the air war",
  "strikes deep and unanswered",
  "tightens its grip on the sea lanes",
];
const AIR_VERBS_STALL = [
  "trades missile barrages, no end in sight",
  "air campaign settles into grim routine",
  "strikes and counter-strikes change little",
];

export function generateNewspaper(
  world: WorldState,
  events: GameEvent[],
  warSummaries: WarMonthSummary[],
  governmentChanges: GovernmentChange[],
  rng: SeededRandom,
  /** The player's country ordered a strike this month (an air war line may credit it). */
  playerStruck = true,
): NewspaperEntry[] {
  const entries: NewspaperEntry[] = [];
  const turn = world.turn;

  // Government changes are always front-page
  for (const change of governmentChanges) {
    const country = world.countries.find((c) => c.id === change.countryId);
    entries.push({
      headline:
        change.kind === "COUP"
          ? `COUP D'ÉTAT IN ${country?.name.toUpperCase() ?? change.countryId}`
          : change.kind === "REVOLUTION"
            ? `REVOLUTION TOPPLES ${(country?.name ?? change.countryId).toUpperCase()} GOVERNMENT`
            : change.kind === "ASSASSINATION"
              ? `LEADER OF ${(country?.name ?? change.countryId).toUpperCase()} ASSASSINATED`
              : change.kind === "IMPEACHMENT"
                ? country?.politicalSystem.type === "PRESIDENTIAL_DEMOCRACY"
                  ? `${change.oldLeader.name.toUpperCase()} IMPEACHED AND REMOVED`
                  : `${(country?.name ?? change.countryId).toUpperCase()} GOVERNMENT FALLS IN NO-CONFIDENCE VOTE`
                : change.isPlayerDeposed
                  ? `VOTERS OUST ${change.oldLeader.name.toUpperCase()}`
                  : `${(country?.name ?? change.countryId).toUpperCase()} VOTES FOR CHANGE`,
      description: change.description,
      relatedCountries: [change.countryId],
      turn,
      category: "GOVERNMENT",
    });
  }

  // Wars: dramatic frontline reporting
  for (const summary of warSummaries) {
    const attacker = world.countries.find((c) => c.id === summary.war.attackerId);
    const defender = world.countries.find((c) => c.id === summary.war.defenderId);
    if (!attacker || !defender) continue;

    if (summary.ended) {
      entries.push({
        headline: summary.ended.winnerId
          ? `${(summary.ended.winnerId === attacker.id ? attacker : defender).name.toUpperCase()} VICTORIOUS`
          : `GUNS FALL SILENT: CEASEFIRE IN ${attacker.name.toUpperCase()}-${defender.name.toUpperCase()} WAR`,
        description: summary.ended.description,
        relatedCountries: [attacker.id, defender.id],
        turn,
        category: "WAR",
      });
      continue;
    }

    const attackerAdvancing = summary.delta > 1.5;
    const monthCasualties = summary.attackerCasualties + summary.defenderCasualties;
    // No shared border, no trenches: air and sea campaigns get their own vocabulary
    const ground = sharesLandBorder(attacker.id, defender.id) !== false;
    // An air war of the player's in a month it ordered no strike never has anyone gaining the
    // upper hand (Ruth kept the pause): the stall wording, from the same draw (the stream holds)
    const quiet =
      !ground && !playerStruck && [attacker.id, defender.id].includes(world.playerCountryId);
    const stalemate = Math.abs(summary.delta) <= 1.5 || quiet;
    const verb =
      quiet && Math.abs(summary.delta) > 1.5
        ? AIR_VERBS_STALL[AIR_VERBS_ADVANCE.indexOf(rng.pick(AIR_VERBS_ADVANCE))]
        : stalemate
          ? rng.pick(ground ? WAR_VERBS_STALL : AIR_VERBS_STALL)
          : rng.pick(ground ? WAR_VERBS_ADVANCE : AIR_VERBS_ADVANCE);
    const leader = attackerAdvancing ? attacker : defender;
    entries.push({
      headline: stalemate
        ? ground
          ? `WAR OF ATTRITION: ${attacker.name} offensive ${verb}`
          : `${attacker.name.toUpperCase()}-${defender.name.toUpperCase()}: ${verb.toUpperCase()}`
        : `${leader.name.toUpperCase()} ${verb.toUpperCase()}`,
      description: `Fighting between ${attacker.name} and ${defender.name} claimed an estimated ${monthCasualties.toLocaleString()} casualties this month. ${
        stalemate
          ? "Military analysts see no end in sight."
          : `${possessive(leader.name)} forces hold the initiative; pressure mounts on ${leader.id === attacker.id ? defender.name : attacker.name} to seek terms.`
      }`,
      relatedCountries: [attacker.id, defender.id],
      turn,
      category: "WAR",
    });
  }

  // Events become stories (government changes already have their own entry)
  for (const event of events) {
    if (event.id.startsWith("evt_gov_")) continue;
    entries.push({
      headline: event.title,
      description: event.description,
      relatedCountries: event.affectedCountries,
      turn,
      category:
        event.type === "NUCLEAR"
          ? "NUCLEAR"
          : event.type === "COVERT"
            ? "COVERT"
            : event.type === "ECONOMY"
              ? "ECONOMY"
              : event.type === "GOVERNMENT"
                ? "GOVERNMENT"
                : event.type === "WAR"
                  ? "WAR"
                  : event.type === "DIPLOMACY" || event.type === "SUMMIT"
                    ? "DIPLOMACY"
                    : "WORLD",
    });
  }

  // World mood piece when quiet
  if (entries.length < 3) {
    const tension = world.globalTension;
    entries.push({
      headline:
        tension > 70
          ? "EDITORIAL: A world holding its breath"
          : tension > 40
            ? "EDITORIAL: Uneasy calm in world affairs"
            : "EDITORIAL: A rare quiet month for diplomacy",
      description:
        tension > 70
          ? "Foreign ministries from Washington to Beijing report crisis staffing. Markets twitch at every communiqué. Historians note that months like these often precede the storm."
          : tension > 40
            ? "No new wars, no fallen governments, yet diplomats privately admit the great questions of our era remain unresolved."
            : "Trade flows, summits conclude amicably, and for one month at least, the world's leaders found more reasons to talk than to fight.",
      relatedCountries: [],
      turn,
      category: "WORLD",
    });
  }

  return entries;
}
