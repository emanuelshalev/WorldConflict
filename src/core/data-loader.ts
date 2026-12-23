import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { startSnapshot } from "./chronicle.js";
import { type Codex, CodexFileSchema, SituationSchema as CodexSituationSchema } from "./codex.js";
import { runDirector } from "./crises.js";
import { generateAgenda } from "./meetings.js";
import { openingChoices, situationOpening } from "./opening.js";
import { RULES } from "./replay.js";
import { combineSeed, createSeed, SeededRandom } from "./seed.js";
import { generateLeaderName, generatePlayerBackstory } from "./systems/government.js";
import { updateBeliefs } from "./systems/intelligence.js";
import { withArticle } from "./text.js";
import {
  type CountryProfile,
  CountryProfileSchema,
  type CountryState,
  CountryStateSchema,
  type Difficulty,
  type GameMode,
  HotspotSchema,
  type InsurgencyLevel,
  LeaderSchema,
  MODE_TURNS,
  type NuclearStatus,
  type ObjectiveCondition,
  ObjectiveConditionSchema,
  ObjectiveSchema,
  PendingDecisionSchema,
  type RegimeType,
  TIER1_COUNTRIES,
  type WorldState,
  WorldStateSchema,
} from "./types.js";

// ============================================================================
// Scenario schema: era leaders, regime/nuclear overrides, relations, alliances
// ============================================================================

const CountryOverrideSchema = z
  .object({
    name: z.string(),
    regimeType: z.string(),
    politicalSystemType: z.string(),
    leaderTitle: z.string(),
    electionCycleMonths: z.number(),
    gdp: z.number(),
    growthRate: z.number(),
    // Structural growth the economy returns to once shocks fade (defaults to growthRate).
    // Set it when growthRate is a war or blockade shock, so drags aren't counted twice.
    trendGrowth: z.number(),
    // Real date of the next national election ("YYYY-MM"); otherwise the clock is staggered
    nextElection: z.string().regex(/^\d{4}-\d{2}$/),
    population: z.number(),
    manpower: z.number(),
    airpower: z.number(),
    militaryBudgetPct: z.number(),
    stability: z.number(),
    legitimacy: z.number(),
    intelLevel: z.number(),
    nuclearStatus: z.string(),
    warheads: z.number(),
    nuclearProgress: z.number(),
    insurgencyLevel: z.string(),
    debtGdpRatio: z.number(),
    approval: z.number(),
    mobilization: z.number(),
    underGlobalEmbargo: z.boolean(),
    embargoedBy: z.array(z.string()),
    leaderStyle: z.string(),
  })
  .partial();
export type CountryOverride = z.infer<typeof CountryOverrideSchema>;

// ============================================================================
// Era map (display only: the title globe; the engine ignores every field here)
// See src/core/era-map.ts and design-worldmap.md 4.2. All optional, so older
// scenario files keep loading.
// ============================================================================

const LngLatSchema = z.tuple([
  z.number().min(-180).max(180), // longitude
  z.number().min(-85).max(85), // latitude
]);

export const EraSituationSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/), // unique within the scenario
  title: z.string().min(1).max(40),
  kind: z.enum(["WAR", "SEA", "REGIME", "NUCLEAR", "TRUCE"]),
  phase: z.enum(["ACTIVE", "BREWING", "FROZEN"]).default("ACTIVE"),
  at: LngLatSchema, // [lng, lat] of the pin
  countries: z.array(z.string()).default([]), // roster ids: the sides shown on the card
  line: z
    .object({ from: z.string(), to: z.string(), style: z.enum(["front", "rival", "blockade"]) })
    .optional(),
  weight: z.number().int().min(1).max(5), // the calm view shows the top 5
  blurb: z.string().min(1).max(160),
  since: z
    .string()
    .regex(/^\d{4}(-\d{2})?$/)
    .optional(), // "1958" or "1958-11"
  flashpointId: z.string().optional(), // "Play it as a Flashpoint"
  codexId: z.string().optional(), // G12 situation briefing
  sources: z.array(z.string()).default([]),
});
export type EraSituation = z.infer<typeof EraSituationSchema>;
/** @deprecated use EraSituation (kept for era-map.ts readability) */
export type Situation = EraSituation;

export const BlocSideSchema = z.enum(["WEST", "WEST2", "EAST", "EAST2", "NONALIGNED", "OTHER"]);
export const BlocSchema = z.object({
  id: z.string(),
  name: z.string(),
  side: BlocSideSchema,
  members: z.array(z.string()), // ADM0_A3 codes, roster or not (CZE, HUN, DDR...)
  note: z.string().optional(),
});
export type Bloc = z.infer<typeof BlocSchema>;

export const EraStatusSchema = z.object({
  status: z.enum(["PART_OF", "NOT_INDEPENDENT"]),
  partOf: z.string().optional(), // required in practice for PART_OF (checked in tests)
  label: z.string(), // era name: "Ukrainian SSR", "Trucial States"
  note: z.string().default(""),
  // The month (YYYY-MM) it becomes a sovereign state, when that falls inside a session
  until: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});
export type EraStatus = z.infer<typeof EraStatusSchema>;

/**
 * Why a nation cannot be led in this era (B-17): it is part of another state or not independent
 * ("Ukrainian SSR", "Trucial States"). Null when it is a state and playable.
 */
export function unplayableReason(scenario: ScenarioData, countryId: string): string | null {
  const era = scenario.eraStatus[countryId];
  if (!era) return null;
  const what = era.status === "PART_OF" ? "is not a state" : "is not independent";
  return `${era.label} ${what} in ${scenario.startYear}.${era.note ? ` ${era.note}` : ""}`;
}

/** A request to lead a nation that does not exist as a state in the chosen era (HTTP 400). */
export class UnplayableNationError extends Error {
  readonly status = 400;
}

export const MapLabelSchema = z.object({
  at: LngLatSchema,
  name: z.string(),
  rank: z.number().int().min(2).max(3),
});
export type MapLabel = z.infer<typeof MapLabelSchema>;

const EraMapFieldsSchema = z.object({
  blocs: z.array(BlocSchema).default([]),
  situations: z.array(EraSituationSchema).max(12).default([]),
  // Keys: roster ids (or any ADM0_A3 code) that are not states in this era
  eraStatus: z.record(z.string(), EraStatusSchema).default({}),
  // Extra ADM0_A3 polygons painted as part of a parent, keyed by parent:
  // { "RUS": ["UKR", "BLR", "EST", ...] } (the Soviet republics)
  merged: z.record(z.string(), z.array(z.string())).default({}),
  mapFocus: LngLatSchema.optional(), // where the globe turns on this era
  mapLabels: z.array(MapLabelSchema).default([]), // era-only names: Czechoslovakia...
  labelAllow: z.array(z.string()).optional(), // pre-1992: non-roster ADM0 names allowed
});

export const ScenarioSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(""),
  startYear: z.number(),
  startMonth: z.number().default(1),
  globalTension: z.number(),
  multipliers: z
    .object({
      gdpGrowth: z.number().default(1),
      militarySpending: z.number().default(1),
      stability: z.number().default(1),
    })
    .default({ gdpGrowth: 1, militarySpending: 1, stability: 1 }),
  initialRelations: z.record(z.string(), z.record(z.string(), z.number())).default({}),
  alliances: z.array(z.array(z.string())).default([]),
  leaders: z
    .record(
      z.string(),
      LeaderSchema.omit({ sinceTurn: true }).partial({ origin: true, style: true }),
    )
    .default({}),
  countryOverrides: z.record(z.string(), CountryOverrideSchema).default({}),
  startingWars: z
    .array(
      z.object({
        attackerId: z.string(),
        defenderId: z.string(),
        frontline: z.number().default(50),
        exhaustion: z.number().min(0).max(100).default(0),
        note: z.string().optional(),
      }),
    )
    .default([]),
  borderDeployments: z
    .array(z.object({ from: z.string(), to: z.string(), troops: z.number() }))
    .default([]),
  // Short "state of the world" briefing shown when the scenario starts
  briefing: z.array(z.string()).default([]),
  // Hot zones that are not states (Gaza, the West Bank): see systems/hotspots.ts
  hotspots: z.array(HotspotSchema).default([]),
  // Term mode, non-electoral seats: the era's own review (the 1990 Politburo judges Gorbachev
  // on holding the Union together, not on a peacetime score), keyed by country
  termReview: z
    .record(
      z.string(),
      z.object({
        title: z.string(),
        briefing: z.string(),
        scorePar: z.number().min(50).max(130),
      }),
    )
    .default({}),
  ...EraMapFieldsSchema.shape,
});
export type ScenarioData = z.infer<typeof ScenarioSchema>;

/** Starting stability: shared by the game (createCountryState) and the era map. */
export function initialStability(
  profile: CountryProfile,
  override: { stability?: number },
  multipliers: { stability: number },
): number {
  return Math.min(100, (override.stability ?? profile.stability) * multipliers.stability);
}

// ============================================================================
// Flashpoints: short authored sessions on top of a base scenario
// ============================================================================

const ScriptedCrisisSchema = z.object({
  turn: z.number(),
  templateId: z.string(),
  headline: z.string(),
  text: z.string(),
  requiresWar: z.tuple([z.string(), z.string()]).optional(),
  decision: PendingDecisionSchema.omit({ id: true, turn: true, deadlineTurn: true }).extend({
    templateId: z.string().optional(),
  }),
});

/**
 * A dated event (data/events/<scenario>.json): a real event of recent history that comes up as
 * one decision in an open world (Term or Legacy) in its real month, for the seats it concerns,
 * scheduled as a flashpoint's scripted crisis is (no draw). Skipped once `requiresWar` is over.
 */
export const DatedEventSchema = ScriptedCrisisSchema.omit({ turn: true }).extend({
  id: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}$/), // YYYY-MM, the month it comes up
  seats: z.array(z.string()).min(1), // the player seats that meet it
  sources: z.array(z.string()).min(2), // two independent sources for every fact on the card
  reality: z.object({ text: z.string(), sources: z.array(z.string()).min(1) }), // what really happened
});
export type DatedEvent = z.infer<typeof DatedEventSchema>;

export const EventsFileSchema = z.object({
  scenarioId: z.string(),
  events: z.array(DatedEventSchema).default([]),
});
export type EventsFile = z.infer<typeof EventsFileSchema>;

/** Months from one YYYY-MM to another (negative when `to` is earlier). */
function monthsBetween(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
}

/**
 * Schedule the dated events an open world meets (design words 6.3): its scenario's events for
 * the player's seat, at the month they fall in, as a flashpoint's scripted crises are scheduled,
 * with no draw. `ids` (a replay's origin.events) schedules exactly those; without it every event
 * for the seat that falls inside the game. Returns the ids scheduled, in the file's order.
 */
export function scheduleEvents(world: WorldState, events: DatedEvent[], ids?: string[]): string[] {
  if (world.mode === "FLASHPOINT") return [];
  const wanted = ids ? new Set(ids) : null;
  const out: string[] = [];
  for (const e of events) {
    const turn = monthsBetween(world.date, e.date);
    const fits = turn >= 0 && turn < world.maxTurns && e.seats.includes(world.playerCountryId);
    if (wanted ? !wanted.has(e.id) : !fits) continue;
    if (turn < 0) continue;
    world.director.scheduled.push({
      templateId: e.templateId,
      turn,
      headline: e.headline,
      text: e.text,
      requiresWar: e.requiresWar,
      decision: {
        ...e.decision,
        id: `dec_${e.id}`,
        turn,
        deadlineTurn: turn + 1,
        templateId: e.decision.templateId ?? e.templateId,
      },
    });
    out.push(e.id);
  }
  return out;
}

/** A condition read from the player's world for the reveal; the label is optional here. */
const RevealConditionSchema = ObjectiveConditionSchema.extend({ label: z.string().default("") });

/**
 * "What really happened", per playable side: one row per topic pairing the real-world outcome
 * with a condition read from the player's world (reveal.ts builds the truth table from it).
 */
export const RealitySchema = z.object({
  asOf: z.string().default("2026-11"),
  rows: z
    .array(
      z.object({
        topic: z.string(),
        real: z.string(), // the real-world outcome, one hedged line
        // Read from the player's world; without it the row is Context (not comparable)
        yours: RevealConditionSchema.optional(),
        // "In your world" text when the condition is met / missed ({firstMet}, {lastMonth})
        yoursText: z.object({ met: z.string(), missed: z.string() }).optional(),
        // Which result beats reality: "met"/"missed"; "same": meeting it matches reality (and
        // missing it is worse); "context": not comparable
        better: z.enum(["met", "missed", "same", "context"]).default("met"),
        // Which result matches reality, when one does (verdict Same instead of Worse)
        same: z.enum(["met", "missed"]).optional(),
      }),
    )
    .default([]),
  fear: z.string().optional(), // "what experts fear": the forward-looking last row
  sources: z.array(z.number()).default([]), // indexes into the flashpoint's `sources`
});
export type RealityData = z.infer<typeof RealitySchema>;

/**
 * The side's signature achievement. `rule` is the player-facing text; `conditions` (all met at
 * the end) and `byTurn` (each first met and held by that month, 1-based) make it checkable.
 */
export const SignatureSchema = z.object({
  id: z.string(),
  name: z.string(),
  rule: z.string().default(""),
  conditions: z.array(RevealConditionSchema).default([]),
  byTurn: z.number().optional(),
});
export type SignatureData = z.infer<typeof SignatureSchema>;

export const FlashpointObjectiveSchema = ObjectiveSchema.extend({
  reality: RealitySchema.optional(),
  signature: SignatureSchema.optional(),
});

export const FlashpointSchema = z.object({
  id: z.string(),
  title: z.string(),
  tagline: z.string(),
  hook: z.string(), // the real-world situation, with dates
  sources: z.array(z.string()).default([]),
  scenarioId: z.string(), // base world
  date: z.string().optional(), // YYYY-MM start override
  turns: z.number().default(12),
  globalTension: z.number().optional(),
  playable: z.array(
    z.object({
      countryId: z.string(),
      role: z.string(),
      difficulty: z.enum(["STEADY", "TOUGH", "BRUTAL"]).default("TOUGH"),
    }),
  ),
  setup: z
    .object({
      wars: z
        .array(
          z.object({
            attackerId: z.string(),
            defenderId: z.string(),
            frontline: z.number(),
            exhaustion: z.number().min(0).max(100).optional(),
          }),
        )
        .default([]),
      // Wars from the base scenario that are over in this flashpoint's timeline
      endWars: z.array(z.object({ a: z.string(), b: z.string() })).default([]),
      relations: z.array(z.object({ a: z.string(), b: z.string(), value: z.number() })).default([]),
      countries: z
        .record(
          z.string(),
          z
            .object({
              stability: z.number(),
              approval: z.number(),
              legitimacy: z.number(),
              mobilization: z.number(),
              nuclearStatus: z.string(),
              nuclearProgress: z.number(),
              insurgencyLevel: z.string(),
              growthRate: z.number(),
              trendGrowth: z.number(),
            })
            .partial(),
        )
        .default({}),
    })
    .default({ wars: [], endWars: [], relations: [], countries: {} }),
  objectives: z.record(z.string(), FlashpointObjectiveSchema),
  scripted: z.record(z.string(), z.array(ScriptedCrisisSchema)).default({}),
  debrief: z.string().default(""),
});
export type FlashpointData = z.infer<typeof FlashpointSchema>;

export interface NewGameOptions {
  scenarioId: string;
  playerCountryId: string;
  seed: number;
  leaderName?: string;
  mode?: GameMode;
  difficulty?: Difficulty;
  flashpointId?: string;
  /** Alternate history (D-56): lead a nation that is not a state in this era. */
  whatIf?: boolean;
  /**
   * The dated events to schedule, by id (a replay passes its origin.events, so a branch never
   * picks up an event added later). Absent: every event of the scenario for the seat.
   */
  events?: string[];
  /** One Term "Start with": an active era situation id the opening crisis is about (opening.ts). */
  opening?: string;
}

export class DataLoader {
  private dataPath: string;
  private countriesCache = new Map<string, CountryProfile>();
  private scenariosCache = new Map<string, ScenarioData>();
  private eventsCache = new Map<string, DatedEvent[]>();

  constructor(dataPath: string) {
    this.dataPath = dataPath;
  }

  loadCountry(iso3: string): CountryProfile {
    const cached = this.countriesCache.get(iso3);
    if (cached) return cached;
    const filePath = join(this.dataPath, "countries", `${iso3}.json`);
    const data = CountryProfileSchema.parse(JSON.parse(readFileSync(filePath, "utf-8")));
    this.countriesCache.set(iso3, data);
    return data;
  }

  loadAllCountries(): CountryProfile[] {
    const countriesDir = join(this.dataPath, "countries");
    const files = readdirSync(countriesDir).filter((f) => f.endsWith(".json"));
    return files.map((file) => this.loadCountry(file.replace(".json", "")));
  }

  loadScenario(scenarioId: string): ScenarioData {
    const cached = this.scenariosCache.get(scenarioId);
    if (cached) return cached;
    const filePath = join(this.dataPath, "scenarios", `${scenarioId}.json`);
    const data = ScenarioSchema.parse(JSON.parse(readFileSync(filePath, "utf-8")));
    this.scenariosCache.set(scenarioId, data);
    return data;
  }

  loadAvailableScenarios(): ScenarioData[] {
    const scenariosDir = join(this.dataPath, "scenarios");
    const files = readdirSync(scenariosDir).filter((f) => f.endsWith(".json"));
    return files.map((file) => this.loadScenario(file.replace(".json", "")));
  }

  loadFlashpoint(id: string): FlashpointData {
    const filePath = join(this.dataPath, "flashpoints", `${id}.json`);
    return FlashpointSchema.parse(JSON.parse(readFileSync(filePath, "utf-8")));
  }

  loadAvailableFlashpoints(): FlashpointData[] {
    const dir = join(this.dataPath, "flashpoints");
    let files: string[] = [];
    try {
      files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    } catch {
      return [];
    }
    return files.map((f) => this.loadFlashpoint(f.replace(".json", "")));
  }

  /** Start any session: a scenario in a mode, or an authored flashpoint. */
  /** The scenario's dated events (data/events/<scenario>.json); none when it has no file. */
  loadEvents(scenarioId: string): DatedEvent[] {
    const cached = this.eventsCache.get(scenarioId);
    if (cached) return cached;
    let events: DatedEvent[] = [];
    try {
      const raw = readFileSync(join(this.dataPath, "events", `${scenarioId}.json`), "utf-8");
      events = EventsFileSchema.parse(JSON.parse(raw)).events;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    }
    this.eventsCache.set(scenarioId, events);
    return events;
  }

  newGame(options: NewGameOptions): WorldState {
    // Deep copy: a game must never share objects with the loader's cached profiles and
    // scenarios, or one game's events would leak into the next (the harness reuses a loader)
    const world = structuredClone(this.buildSession(options));
    // Recent history in an open world: its dated events, scheduled before the opening so an event
    // of the first month is on the first desk (a copy: the director keeps the decisions it puts out)
    const events = scheduleEvents(
      world,
      structuredClone(this.loadEvents(world.scenarioId)),
      options.events,
    );
    // Cold open: the first crisis is on the desk the moment you take office
    const rng = new SeededRandom(combineSeed(world.seed, 31337));
    const picked = options.opening ? this.openingSituation(world, options.opening) : null;
    const chosen = picked ? situationOpening(world, picked, rng) : null;
    if (chosen) {
      world.pendingDecisions = [chosen.decision];
      world.eventQueue = [chosen.event];
      world.director.lastUsed[chosen.decision.templateId] = world.turn;
      world.director.dramaDebt = 0;
    } else {
      const opening = runDirector(world, rng);
      world.pendingDecisions = opening.decisions;
      world.eventQueue = opening.events;
    }
    world.agenda = generateAgenda(world);
    // The opening picture the end reveal measures against (chronicle.ts)
    world.chronicle = startSnapshot(world);
    // What a replay or a branch needs to rebuild this opening (POST /branch)
    world.origin = {
      scenarioId: world.scenarioId,
      playerCountryId: world.playerCountryId,
      seed: world.seed,
      mode: world.mode,
      difficulty: world.difficulty,
      flashpointId: world.flashpointId,
      ...(options.leaderName ? { leaderName: options.leaderName } : {}),
      // Only a seat that needed it is alternate history (a real state ignores the flag)
      ...(options.whatIf &&
      !options.flashpointId &&
      unplayableReason(this.loadScenario(world.scenarioId), world.playerCountryId)
        ? { whatIf: true }
        : {}),
      ...(chosen && picked ? { opening: picked.id } : {}),
      rules: RULES,
      ...(events.length ? { events } : {}),
    };
    world.inputs = [];
    return world;
  }

  /** The active situation a One Term opens on; throws on an unknown or inactive one. */
  private openingSituation(world: WorldState, id: string): EraSituation | null {
    if (world.mode === "FLASHPOINT") return null; // a flashpoint scripts its own opening
    const s = openingChoices(this.loadScenario(world.scenarioId).situations).find(
      (x) => x.id === id,
    );
    if (!s) throw new UnplayableNationError(`No active situation "${id}" in ${world.scenarioId}`);
    return s;
  }

  private buildSession(options: NewGameOptions): WorldState {
    const { playerCountryId, seed, leaderName, difficulty = "STATESMAN" } = options;
    if (options.flashpointId) {
      const fp = this.loadFlashpoint(options.flashpointId);
      if (!fp.playable.some((p) => p.countryId === playerCountryId)) {
        throw new Error(`${playerCountryId} is not playable in ${fp.title}`);
      }
      const world = this.initializeWorldState(fp.scenarioId, playerCountryId, seed, leaderName);
      this.applyFlashpoint(world, fp);
      world.mode = "FLASHPOINT";
      world.difficulty = difficulty;
      return world;
    }
    const eraScenario = this.loadScenario(options.scenarioId);
    const reason = unplayableReason(eraScenario, playerCountryId);
    // D-56: a nation that is not a state in the era is led only as alternate history ("What if")
    if (reason && !options.whatIf)
      throw new UnplayableNationError(
        `${reason} Turn on "What if" to lead it as alternate history.`,
      );
    const world = this.initializeWorldState(options.scenarioId, playerCountryId, seed, leaderName);
    if (reason) {
      const era = eraScenario.eraStatus[playerCountryId];
      const name = world.countries.find((c) => c.id === playerCountryId)?.name ?? playerCountryId;
      world.playerBackstory = `What if: in this alternate history, ${name} is a sovereign state in ${eraScenario.startYear} (in real history: ${era?.label ?? name}). ${world.playerBackstory}`;
    }
    const mode = options.mode ?? "TERM";
    world.mode = mode;
    world.difficulty = difficulty;
    world.maxTurns = MODE_TURNS[mode];
    const player = world.countries.find((c) => c.id === playerCountryId);
    if (player && mode === "TERM" && player.politicalSystem.electionCycleMonths > 0) {
      // One electoral term: the election is the finale
      player.politicalSystem.nextElectionTurn = world.maxTurns - 1;
    }
    if (player && mode !== "LEGACY") {
      const electoral = player.politicalSystem.electionCycleMonths > 0;
      if (mode === "FLASHPOINT") {
        world.objective = {
          title: "Weather the storm",
          briefing: `A year of crises lies ahead for ${player.name}. Stay in power and leave the country stronger than you found it.`,
          primary: [],
          bonus: [
            { kind: "SCORE_PAR", min: 110, label: "Score of 110+" },
            { kind: "STAT_MIN", stat: "stability", min: 55, label: "Stability of 55%+ at the end" },
          ],
          par: 110,
          debrief: "",
        };
        return world;
      }
      const review = electoral
        ? undefined
        : this.loadScenario(options.scenarioId).termReview[playerCountryId];
      const reviewPar = review?.scorePar ?? 100;
      world.objective = {
        title: electoral
          ? "Win the coming election"
          : (review?.title ?? "Survive the inner circle's review"),
        briefing: electoral
          ? `Govern ${player.name} through four turbulent years, then face the voters. Lose them and you lose everything.`
          : (review?.briefing ??
            `No ballot box can remove you, but the ${player.politicalSystem.type === "ONE_PARTY_STATE" ? "Party" : "inner circle"} reviews your record at the end of four years. Deliver order, legitimacy and results.`),
        primary: electoral
          ? []
          : [
              {
                kind: "STAT_MIN",
                stat: "legitimacy",
                min: 40,
                label: "Legitimacy of 40%+ at the review",
              },
              {
                kind: "STAT_MIN",
                stat: "stability",
                min: 35,
                label: "Stability of 35%+ at the review",
              },
              {
                kind: "SCORE_PAR",
                min: reviewPar,
                label: `Score of ${reviewPar}+ at the review`,
              },
            ],
        bonus: [
          { kind: "SCORE_PAR", min: 115, label: "Score of 115+" },
          foreignPolicyGoal(world, player),
        ],
        par: 115,
        debrief: "",
      };
    }
    return world;
  }

  private applyFlashpoint(world: WorldState, fp: FlashpointData): void {
    world.flashpointId = fp.id;
    world.maxTurns = fp.turns;
    if (fp.date) world.date = fp.date;
    if (fp.globalTension !== undefined) world.globalTension = fp.globalTension;
    const byId = new Map(world.countries.map((c) => [c.id, c]));
    for (const e of fp.setup.endWars) {
      world.wars = world.wars.filter(
        (w) =>
          !(
            (w.attackerId === e.a && w.defenderId === e.b) ||
            (w.attackerId === e.b && w.defenderId === e.a)
          ),
      );
      const a = byId.get(e.a);
      const b = byId.get(e.b);
      if (a) a.atWarWith = a.atWarWith.filter((id) => id !== e.b);
      if (b) b.atWarWith = b.atWarWith.filter((id) => id !== e.a);
    }
    for (const w of fp.setup.wars) {
      const a = byId.get(w.attackerId);
      const d = byId.get(w.defenderId);
      const existing = world.wars.find(
        (x) => x.attackerId === w.attackerId && x.defenderId === w.defenderId,
      );
      if (existing) {
        existing.frontline = w.frontline;
        if (w.exhaustion !== undefined) existing.exhaustion = w.exhaustion;
        continue;
      }
      if (!a || !d || a.atWarWith.includes(d.id)) continue;
      a.atWarWith.push(d.id);
      d.atWarWith.push(a.id);
      a.relations[d.id] = -100;
      d.relations[a.id] = -100;
      world.wars.push({
        id: `war_${a.id}_${d.id}_0`,
        attackerId: a.id,
        defenderId: d.id,
        startTurn: 0,
        frontline: w.frontline,
        attackerCasualties: 0,
        defenderCasualties: 0,
        exhaustion: w.exhaustion ?? 0,
      });
    }
    for (const r of fp.setup.relations) {
      const a = byId.get(r.a);
      const b = byId.get(r.b);
      if (a) a.relations[r.b] = r.value;
      if (b) b.relations[r.a] = r.value;
    }
    for (const [id, o] of Object.entries(fp.setup.countries)) {
      const c = byId.get(id);
      if (!c) continue;
      if (o.stability !== undefined) c.stability = o.stability;
      if (o.approval !== undefined) c.approval = o.approval;
      if (o.legitimacy !== undefined) c.legitimacy = o.legitimacy;
      if (o.mobilization !== undefined) c.mobilizationLevel = o.mobilization;
      if (o.growthRate !== undefined) {
        c.growthRate = o.growthRate;
        c.realGrowth = o.growthRate;
        c.trendGrowth = o.trendGrowth ?? o.growthRate;
      } else if (o.trendGrowth !== undefined) c.trendGrowth = o.trendGrowth;
      if (o.insurgencyLevel) c.insurgencyLevel = o.insurgencyLevel as InsurgencyLevel;
      if (o.nuclearStatus) c.nuclear.status = o.nuclearStatus as NuclearStatus;
      if (o.nuclearProgress !== undefined) {
        c.nuclear.progress = o.nuclearProgress;
        c.nuclear.funded = c.nuclear.status === "DEVELOPING";
      }
    }
    const player = byId.get(world.playerCountryId);
    if (player && player.politicalSystem.nextElectionTurn !== null) {
      // Short sessions are about the crisis, not the electoral calendar
      player.politicalSystem.nextElectionTurn = Math.max(
        player.politicalSystem.nextElectionTurn,
        fp.turns + 1,
      );
    }
    // Reality rows and the signature stay in the flashpoint file: the reveal reads them from there
    const {
      reality: _reality,
      signature: _signature,
      ...objective
    } = fp.objectives[world.playerCountryId] ?? {};
    world.objective = "title" in objective ? (objective as WorldState["objective"]) : null;
    if (world.objective && !world.objective.debrief) world.objective.debrief = fp.debrief;
    // The flashpoint's own brief is the backstory: a generic rise-to-power story would contradict it
    if (player) {
      const role = fp.playable.find((p) => p.countryId === player.id)?.role;
      const who = `You are ${player.leader.title} ${player.leader.name} of ${withArticle(player.name)}.`;
      world.playerBackstory = [who, world.objective?.briefing ?? role ?? fp.hook]
        .filter(Boolean)
        .join(" ");
    }
    world.director.scheduled = (fp.scripted[world.playerCountryId] ?? []).map((sc) => ({
      templateId: sc.templateId,
      turn: sc.turn,
      headline: sc.headline,
      text: sc.text,
      requiresWar: sc.requiresWar,
      decision: {
        ...sc.decision,
        id: `dec_${sc.templateId}`,
        turn: sc.turn,
        deadlineTurn: sc.turn + 1,
        templateId: sc.decision.templateId ?? sc.templateId,
      },
    }));
    updateBeliefs(world, new SeededRandom(combineSeed(world.seed, 4242)));
  }

  createCountryState(
    profile: CountryProfile,
    scenario: ScenarioData,
    seed: number,
    playerCountryId: string,
    playerLeaderName?: string,
  ): CountryState {
    const override = scenario.countryOverrides[profile.id] ?? {};
    const { multipliers } = scenario;
    const rng = new SeededRandom(combineSeed(seed, createSeed(scenario.startYear, profile.id)));

    const regimeType = (override.regimeType as RegimeType) ?? profile.regimeType;
    const electionCycleMonths =
      override.electionCycleMonths ?? profile.politicalSystem.electionCycleMonths;
    const isPlayer = profile.id === playerCountryId;

    // Election clock: stagger first elections deterministically
    const staggered =
      electionCycleMonths > 0 ? rng.nextInt(8, Math.max(9, electionCycleMonths)) : null;
    const nextElectionTurn =
      electionCycleMonths > 0 && override.nextElection
        ? monthsUntil(
            scenario.startYear,
            scenario.startMonth,
            override.nextElection,
            electionCycleMonths,
          )
        : staggered;

    const scenarioLeader = scenario.leaders[profile.id];
    const leader = {
      // The player governs as the real leader of the era unless they name their own
      name: isPlayer
        ? (playerLeaderName ?? scenarioLeader?.name ?? generateLeaderName(profile.id, rng))
        : (scenarioLeader?.name ?? generateLeaderName(profile.id, rng)),
      title: scenarioLeader?.title ?? override.leaderTitle ?? profile.politicalSystem.leaderTitle,
      style: scenarioLeader?.style ?? "PRAGMATIC",
      origin: scenarioLeader?.origin ?? "ELECTED",
      sinceTurn: 0,
      // The era file's real start date ("President since 2019"), unless the player named a new leader
      sinceDate:
        (isPlayer && playerLeaderName ? undefined : scenarioLeader?.sinceDate) ??
        `${scenario.startYear}-01`,
    } as const;

    const nuclearStatus =
      (override.nuclearStatus as NuclearStatus) ?? profile.military.nuclearStatus;

    const legitimacy = override.legitimacy ?? profile.legitimacy;
    const stability = initialStability(profile, override, multipliers);

    return CountryStateSchema.parse({
      id: profile.id,
      name: override.name ?? profile.name,
      iso3: profile.iso3 ?? profile.id,
      population: override.population ?? profile.population,

      regimeType,
      politicalSystem: {
        type: override.politicalSystemType ?? profile.politicalSystem.type,
        powerCenters: profile.politicalSystem.powerCenters,
        electionCycleMonths,
        nextElectionTurn,
        leaderTitle: override.leaderTitle ?? profile.politicalSystem.leaderTitle,
      },
      leader: { ...leader },
      approval: override.approval ?? Math.round((legitimacy + stability) / 2),

      gdp: override.gdp ?? profile.economy.gdp,
      growthRate: (override.growthRate ?? profile.economy.growthRate) * multipliers.gdpGrowth,
      realGrowth: (override.growthRate ?? profile.economy.growthRate) * multipliers.gdpGrowth,
      trendGrowth:
        (override.trendGrowth ?? override.growthRate ?? profile.economy.growthRate) *
        multipliers.gdpGrowth,
      debtGdpRatio: override.debtGdpRatio ?? profile.economy.debtGdpRatio,
      militaryBudgetPercent: Math.min(
        40,
        (override.militaryBudgetPct ?? profile.militaryBudgetPct) * multipliers.militarySpending,
      ),
      baseMilitaryBudget: Math.min(
        40,
        (override.militaryBudgetPct ?? profile.militaryBudgetPct) * multipliers.militarySpending,
      ),
      economyProfile: profile.economy,

      manpower: override.manpower ?? profile.military.manpower,
      airpower: override.airpower ?? profile.military.airpower,
      mobilizationLevel: override.mobilization ?? 10,
      doctrine: profile.military.doctrine,
      borderDeployments: [],
      supplierRelations: Object.fromEntries(profile.military.arms_suppliers.map((s) => [s, 50])),
      nuclear: {
        status: nuclearStatus,
        progress:
          override.nuclearProgress ??
          (nuclearStatus === "TESTED" || nuclearStatus === "ARMED"
            ? 100
            : nuclearStatus === "DEVELOPING"
              ? 40
              : 0),
        funded: nuclearStatus === "DEVELOPING",
        consecutiveStrikesTaken: 0,
        warheads: override.warheads ?? profile.military.warheads,
      },

      relations: {},
      alliances: [],
      atWarWith: [],
      diplomaticStances: {},

      stability,
      legitimacy,
      insurgencyLevel: (override.insurgencyLevel as InsurgencyLevel) ?? profile.insurgencyLevel,
      policingTactic: "SOFT",
      internalDivisions: structuredClone(profile.internalDivisions),

      intelLevel: override.intelLevel ?? profile.intelLevel,
      counterIntelLevel: Math.round((override.intelLevel ?? profile.intelLevel) * 0.7),
      beliefs: {},

      goals: structuredClone(profile.goals),
      personality: structuredClone(profile.personality),
      redLines: structuredClone(profile.redLines),
      history: structuredClone(profile.history),

      capital: profile.geo?.capital?.coordinates,
      collapsed: false,
      embargoedBy: override.embargoedBy ?? [],
      underGlobalEmbargo: override.underGlobalEmbargo ?? false,
    });
  }

  initializeWorldState(
    scenarioId: string,
    playerCountryId: string,
    seed: number,
    playerLeaderName?: string,
  ): WorldState {
    const scenario = this.loadScenario(scenarioId);
    const allCountries = this.loadAllCountries();

    const tier1 = allCountries.filter((c) =>
      TIER1_COUNTRIES.includes(c.id as (typeof TIER1_COUNTRIES)[number]),
    );

    const countries = tier1.map((profile) =>
      this.createCountryState(profile, scenario, seed, playerCountryId, playerLeaderName),
    );

    this.applyScenarioRelations(countries, scenario);
    this.applyScenarioAlliances(countries, scenario);
    applyEraStatus(countries, scenario, playerCountryId);

    const date = `${scenario.startYear}-${String(scenario.startMonth).padStart(2, "0")}`;

    const world: WorldState = WorldStateSchema.parse({
      scenarioId,
      turn: 0,
      date,
      countries,
      wars: [],
      globalTension: scenario.globalTension,
      hotspots: scenario.hotspots,
      eventQueue: [],
      seed,
      playerCountryId,
      newspaper: [],
      pendingDecisions: [],
      timeline: [],
      score: { economic: 25, security: 25, approval: 25, prestige: 25, total: 100 },
      scoreHistory: [],
      gameOver: null,
      playerBackstory: "",
      blocs: scenario.blocs.map((b) => ({ id: b.id, side: b.side, members: [...b.members] })),
    });

    // Starting wars from the scenario
    for (const sw of scenario.startingWars) {
      const attacker = world.countries.find((c) => c.id === sw.attackerId);
      const defender = world.countries.find((c) => c.id === sw.defenderId);
      if (attacker && defender) {
        attacker.atWarWith.push(defender.id);
        defender.atWarWith.push(attacker.id);
        attacker.relations[defender.id] = -100;
        defender.relations[attacker.id] = -100;
        world.wars.push({
          id: `war_${sw.attackerId}_${sw.defenderId}_0`,
          attackerId: sw.attackerId,
          defenderId: sw.defenderId,
          startTurn: 0,
          frontline: sw.frontline,
          attackerCasualties: 0,
          defenderCasualties: 0,
          exhaustion: sw.exhaustion,
        });
      }
    }
    for (const bd of scenario.borderDeployments) {
      const from = world.countries.find((c) => c.id === bd.from);
      if (from && world.countries.some((c) => c.id === bd.to)) {
        from.borderDeployments.push({ targetCountryId: bd.to, troops: bd.troops });
      }
    }

    // Player onboarding: rise-to-power backstory shifts starting legitimacy
    const player = world.countries.find((c) => c.id === playerCountryId);
    if (player) {
      const rng = new SeededRandom(combineSeed(seed, 7777));
      const realLeader = !playerLeaderName && !!scenario.leaders[playerCountryId]?.name;
      world.playerBackstory = realLeader
        ? realLeaderBackstory(player)
        : generatePlayerBackstory(player, rng);
      player.leader.sinceTurn = 0;
    }

    // Initial intelligence picture so the player view works on turn 0
    updateBeliefs(world, new SeededRandom(combineSeed(seed, 12345)));

    return world;
  }

  private applyScenarioRelations(countries: CountryState[], scenario: ScenarioData): void {
    for (const country of countries) {
      const scenarioRelations = scenario.initialRelations[country.id];
      if (scenarioRelations) {
        country.relations = { ...scenarioRelations };
      }
    }
    // Fill gaps: symmetry, then history-informed defaults
    for (const country of countries) {
      for (const other of countries) {
        if (country.id === other.id) continue;
        if (country.relations[other.id] === undefined) {
          const reverse = other.relations[country.id];
          if (reverse !== undefined) {
            country.relations[other.id] = Math.round(reverse * 0.9);
            continue;
          }
          let base = 0;
          if ((country.history.historicalAllies ?? []).includes(other.id)) base += 40;
          if ((country.history.historicalRivals ?? []).includes(other.id)) base -= 45;
          if (country.regimeType === other.regimeType) base += 10;
          country.relations[other.id] = Math.max(-100, Math.min(100, base));
        }
      }
    }
  }

  private applyScenarioAlliances(countries: CountryState[], scenario: ScenarioData): void {
    for (const group of scenario.alliances) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const a = countries.find((c) => c.id === group[i]);
          const b = countries.find((c) => c.id === group[j]);
          if (!a || !b) continue;
          if (!a.alliances.includes(b.id)) a.alliances.push(b.id);
          if (!b.alliances.includes(a.id)) b.alliances.push(a.id);
          // Allies start warm: unless the scenario authored a cooler relationship
          // (e.g. US–Denmark over Greenland, Russia–China in 1960)
          if (
            scenario.initialRelations[a.id]?.[b.id] === undefined &&
            (a.relations[b.id] ?? 0) < 60
          )
            a.relations[b.id] = 70;
          if (
            scenario.initialRelations[b.id]?.[a.id] === undefined &&
            (b.relations[a.id] ?? 0) < 60
          )
            b.relations[a.id] = 70;
        }
      }
    }
  }

  // --- Codex (design-learn.md §7): data/codex/*.json entries, data/codex/situations/*.json ---
  private codexCache: Codex | null = null;

  /** The whole codex, validated. A deep copy: callers may not mutate the cache. */
  loadCodex(): Codex {
    if (!this.codexCache) {
      const dir = join(this.dataPath, "codex");
      const jsonIn = (d: string): string[] => {
        try {
          return readdirSync(d)
            .filter((f) => f.endsWith(".json"))
            .sort();
        } catch {
          return [];
        }
      };
      const read = (path: string): unknown => JSON.parse(readFileSync(path, "utf-8"));
      const entries = jsonIn(dir).flatMap((f) => {
        const parsed = CodexFileSchema.safeParse(read(join(dir, f)));
        if (!parsed.success) throw new Error(`data/codex/${f}: ${parsed.error.message}`);
        return parsed.data;
      });
      const sitDir = join(dir, "situations");
      const situations = jsonIn(sitDir).map((f) => {
        const parsed = CodexSituationSchema.safeParse(read(join(sitDir, f)));
        if (!parsed.success) throw new Error(`data/codex/situations/${f}: ${parsed.error.message}`);
        if (parsed.data.id !== f.replace(/\.json$/, "")) {
          throw new Error(`data/codex/situations/${f}: id "${parsed.data.id}" must match the file`);
        }
        return parsed.data;
      });
      this.codexCache = { entries, situations };
    }
    return structuredClone(this.codexCache);
  }

  /**
   * A fingerprint of the files the codex payload is built from (codex entries, situations,
   * scenarios, flashpoints): every file's name, size and mtime. It changes when a data file is
   * edited, added or removed, so a dev server can drop its caches instead of serving stale data.
   */
  codexStamp(): string {
    const parts: string[] = [];
    for (const sub of ["codex", "codex/situations", "scenarios", "flashpoints"]) {
      const dir = join(this.dataPath, sub);
      let files: string[] = [];
      try {
        files = readdirSync(dir)
          .filter((f) => f.endsWith(".json"))
          .sort();
      } catch {
        continue;
      }
      for (const f of files) {
        try {
          const st = statSync(join(dir, f));
          parts.push(`${sub}/${f}:${st.size}:${st.mtimeMs}`);
        } catch {
          // Removed between the listing and the stat: the next stamp sees it gone.
        }
      }
    }
    return parts.join("|");
  }

  clearCache(): void {
    this.codexCache = null;
    this.countriesCache.clear();
    this.scenariosCache.clear();
  }
}

/**
 * Marks the countries that are not sovereign states at the scenario date (era.ts) and drops
 * their pacts. The player's own country is never marked: playability is decided elsewhere.
 */
function applyEraStatus(
  countries: CountryState[],
  scenario: ScenarioData,
  playerCountryId: string,
): void {
  const start = `${scenario.startYear}-${String(scenario.startMonth).padStart(2, "0")}`;
  const absent = new Set<string>();
  for (const c of countries) {
    const era = scenario.eraStatus[c.id];
    if (!era || c.id === playerCountryId) continue;
    if (era.until && era.until <= start) continue;
    c.eraStatus = era.status;
    if (era.until) c.eraUntil = era.until;
    absent.add(c.id);
  }
  for (const c of countries) {
    if (absent.has(c.id)) c.alliances = [];
    else c.alliances = c.alliances.filter((id) => !absent.has(id));
  }
}

export function createDataLoader(dataPath?: string): DataLoader {
  const path = dataPath ?? join(process.cwd(), "data");
  return new DataLoader(path);
}

/** Backstory for the era's real leader: who they are and what they inherit, no invented coronation. */
function realLeaderBackstory(player: CountryState): string {
  const context =
    player.atWarWith.length > 0
      ? "The country is at war, and every decision now carries a body count."
      : player.stability < 45
        ? "The streets are restless and your security chiefs deliver grim briefings."
        : "Allies and rivals alike are watching what you do next.";
  return `You are ${player.leader.title} ${player.leader.name} of ${withArticle(player.name)}. The office, the record and the enemies are yours. ${context}`;
}

/** Turns from the scenario start to a "YYYY-MM" date, rolled forward a cycle if it has passed. */
export function monthsUntil(
  startYear: number,
  startMonth: number,
  date: string,
  cycleMonths: number,
): number {
  const [y, m] = date.split("-").map(Number);
  let months = (y - startYear) * 12 + (m - startMonth);
  while (months < 1 && cycleMonths > 0) months += cycleMonths;
  return Math.max(1, months);
}

/**
 * A Term's statecraft bonus, designed to need active diplomacy and to be reachable:
 * - at war: make peace and rebuild ties with the enemy (a war pins relations at -100,
 *   so it takes a ceasefire and then courting; a war that ends by itself isn't enough);
 * - otherwise: the most reachable real rival (relations -10 or worse, no troops massed
 *   on that border), +30 by the end;
 * - no real rival: a strategic partnership with a major power you are lukewarm with.
 */
function foreignPolicyGoal(world: WorldState, player: CountryState): ObjectiveCondition {
  const byId = (id: string) => world.countries.find((c) => c.id === id);
  const name = (id: string) => byId(id)?.name ?? id;
  const rel = (id: string) => Math.round(player.relations[id] ?? 0);
  const enemy = player.atWarWith[0];
  if (enemy) {
    const min = Math.min(-20, rel(enemy) + 30);
    return {
      kind: "RELATION_MIN",
      targetId: enemy,
      min,
      label: `Make peace with ${withArticle(name(enemy))} and rebuild ties (relations ${rel(enemy)} → ${min}+ by the end)`,
    };
  }
  const massed = (id: string) =>
    player.borderDeployments.some((d) => d.targetCountryId === id) ||
    (byId(id)?.borderDeployments ?? []).some((d) => d.targetCountryId === player.id);
  const rivals = (player.history.historicalRivals ?? []).filter((id) => {
    const c = byId(id);
    return c && !c.collapsed && rel(id) <= -10 && !massed(id);
  });
  if (rivals.length) {
    const reachable = [...rivals].sort((a, b) => rel(b) - rel(a))[0];
    const min = Math.min(20, rel(reachable) + 30);
    return {
      kind: "RELATION_MIN",
      targetId: reachable,
      min,
      label: `Mend ties with ${withArticle(name(reachable))} (relations ${rel(reachable)} → ${min}+ by the end)`,
    };
  }
  // Prefer natural partners (historical allies, then the sphere of influence), then major powers
  const open = (id: string) => {
    const c = byId(id);
    return (
      !!c && c.id !== player.id && !c.collapsed && !player.alliances.includes(id) && rel(id) < 60
    );
  };
  const natural = [
    ...(player.history.historicalAllies ?? []),
    ...(player.history.sphereOfInfluence ?? []),
  ].filter(open);
  const powers = world.countries
    .filter((c) => open(c.id))
    .sort((a, b) => b.gdp - a.gdp)
    .slice(0, 10)
    .map((c) => c.id);
  const pool = natural.length ? natural : powers;
  const partnerId =
    [...pool].sort((a, b) => Math.abs(rel(a) - 25) - Math.abs(rel(b) - 25))[0] ??
    world.countries.find((c) => c.id !== player.id)?.id ??
    player.id;
  const partner = byId(partnerId) ?? player;
  return {
    kind: "RELATION_MIN",
    targetId: partner.id,
    min: 80,
    label: `Build a strategic partnership with ${withArticle(name(partner.id))} (relations ${rel(partner.id)} → 80+ by the end)`,
  };
}
