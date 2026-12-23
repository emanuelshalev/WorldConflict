/**
 * The leader's calendar: phone calls from other leaders, staff meetings, state visits and
 * interviews, generated each month from the state of the world. The player has a few slots
 * a month; meetings left unattended go to a deputy (a small snub for a leader who called).
 * Pure and deterministic: a dedicated seeded stream, so the calendar never perturbs the rest
 * of the simulation's randomness.
 */

import {
  CALL_POOLS,
  type CallAsk,
  type CallKind,
  type CallNews,
  type PoolAnswer,
  type PoolFamily,
  type PoolLine,
} from "./callPools.js";
import { isPresent } from "./era.js";
import { sharesLandBorder } from "./geography.js";
import { combineSeed, SeededRandom } from "./seed.js";
import { hotspotSummary } from "./systems/hotspots.js";
import { withArticle } from "./text.js";
import type { CountryState, DecisionOption, Hotspot, Meeting, WorldState } from "./types.js";
import { applyYou, fillYou, linesFor, MINISTER_YOU } from "./youLines.js";

export const MEETING_SLOTS = 3;
const GREAT_POWERS = new Set([
  "USA",
  "CHN",
  "RUS",
  "IND",
  "DEU",
  "FRA",
  "GBR",
  "JPN",
  "TUR",
  "SAU",
]);

const opt = (
  id: string,
  label: string,
  description: string,
  effects: Record<string, number> = {},
  tensionDelta = 0,
): DecisionOption => ({ id, label, description, effects, tensionDelta, actions: [], backedBy: [] });

const pct = (v: number) => `${Math.round(v)}%`;
const strongest = (world: WorldState, exclude: string[]) =>
  world.countries
    .filter((c) => GREAT_POWERS.has(c.id) && !exclude.includes(c.id) && isPresent(c))
    .sort((a, b) => b.gdp - a.gdp)[0];
const leaderOf = (c: CountryState) => `${c.leader.title} ${c.leader.name}`;

/** A country at the start of a sentence: "The United States", "Iran". */
const theName = (name: string) => {
  const s = withArticle(name);
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** A leader who called does not call again within this many months unless something changed. */
export const CALL_WINDOW = 6;
/** A staff topic is not held again within this many months unless its measure got 10 worse. */
export const STAFF_WINDOW = 4;
/** Months between two interviews, and between two state visits. */
export const PRESS_WINDOW = 4;
export const VISIT_WINDOW = 6;

const ASK_KIND: Record<CallKind, NonNullable<Meeting["askKind"]>> = {
  terms: "TERMS",
  side: "TAKE_SIDE",
  move: "YOUR_MOVE",
  rival: "RIVAL",
  zone: "HOT_ZONE",
  trade: "TRADE",
};
const POOL = Object.fromEntries(CALL_POOLS.map((a) => [a.kind, a])) as Record<CallKind, CallAsk>;
/** Governments a hot zone draws in beyond its neighbours. */
const ZONE_POWERS = new Set(["TUR", "SAU", "ARE", "QAT"]);
const COVERT = /^INTEL_/;

/** What a leader would call about, or null: he calls only to ask for something of his own. */
interface CallerAsk {
  kind: CallKind;
  family?: PoolFamily;
  enemy?: CountryState;
  rival?: CountryState;
  zone?: Hotspot;
}

/** Orders the player gave on this country last month that it knows of (they ran, not hidden). */
function ordersOn(world: WorldState, id: string) {
  return (world.turnReport?.orders ?? []).filter(
    (o) =>
      o.target === id &&
      o.status !== "REFUSED" &&
      o.status !== "NO_EFFECT" &&
      (o.ok || o.status === "FAILED"),
  );
}

/** The first ask that holds for this leader (month rules 2.3, call-pools.json), in order. */
function askOf(world: WorldState, player: CountryState, c: CountryState): CallerAsk | null {
  if (player.atWarWith.includes(c.id)) return { kind: "terms" };
  const enemies = c.atWarWith
    .filter((id) => id !== player.id)
    .map((id) => world.countries.find((x) => x.id === id))
    .filter((x): x is CountryState => !!x && isPresent(x))
    .sort((a, b) => b.gdp - a.gdp);
  if (enemies.length) return { kind: "side", enemy: enemies[0] };
  const mine = ordersOn(world, c.id);
  for (const family of POOL.move.families ?? []) {
    const hit = mine.some(
      (o) =>
        family.orders.includes(o.type ?? "") ||
        (family.covertExposed &&
          COVERT.test(o.type ?? "") &&
          o.status === "PARTLY" &&
          /knows it was us/.test(o.reason ?? "")),
    );
    if (hit) return { kind: "move", family };
  }
  if (player.alliances.includes(c.id) || (c.relations[player.id] ?? 0) >= 50) {
    const rival = (c.history?.historicalRivals ?? [])
      .map((id) => world.countries.find((x) => x.id === id))
      .filter((x): x is CountryState => !!x && x.id !== player.id && isPresent(x))
      .filter((x) => (player.relations[x.id] ?? 0) >= 0)
      .sort((a, b) => (player.relations[b.id] ?? 0) - (player.relations[a.id] ?? 0))[0];
    if (rival) return { kind: "rival", rival };
  }
  const zone = world.hotspots.find(
    (h) =>
      (h.violence >= 40 || h.humanitarian >= 55) &&
      player.id !== h.occupier &&
      player.id !== h.people &&
      c.id !== h.occupier &&
      c.id !== h.people &&
      (sharesLandBorder(c.id, h.occupier) === true ||
        sharesLandBorder(c.id, h.people) === true ||
        ZONE_POWERS.has(c.id)),
  );
  if (zone) return { kind: "zone", zone };
  const resources = c.economyProfile?.keyResources ?? [];
  if (
    (c.relations[player.id] ?? 0) >= 0 &&
    (GREAT_POWERS.has(c.id) || resources.includes("oil") || resources.includes("gas"))
  )
    return { kind: "trade" };
  return null;
}

/** Our front against them, from our side (undefined when not at war). */
function frontWith(
  world: WorldState,
  player: CountryState,
  other: CountryState,
): number | undefined {
  const war = world.wars.find(
    (w) =>
      (w.attackerId === player.id && w.defenderId === other.id) ||
      (w.defenderId === player.id && w.attackerId === other.id),
  );
  if (!war) return undefined;
  return war.attackerId === player.id ? war.frontline : 100 - war.frontline;
}

/**
 * What changed since this leader last called (month rules 2.3): the front moved 8+ his way or
 * ours, his view of us moved 15+, a war between us started or ended, a pact was signed or broken.
 * Undefined when he has not called before or nothing big moved.
 */
function callNews(
  world: WorldState,
  player: CountryState,
  other: CountryState,
): CallNews | "war" | "pact" | undefined {
  const last = world.director.calls?.[other.id];
  if (!last) return undefined;
  const front = frontWith(world, player, other);
  if ((front === undefined) !== (last.front === undefined)) return "war";
  if (front !== undefined && last.front !== undefined && Math.abs(front - last.front) >= 8)
    return front > last.front ? "front_yours" : "front_his";
  const view = (other.relations[player.id] ?? 0) - last.rel;
  if (Math.abs(view) >= 15) return view > 0 ? "warmer" : "colder";
  if ((last.pact ?? false) !== player.alliances.includes(other.id)) return "pact";
  return undefined;
}

/** The pool a call draws its lines and answers from, and its used-line key. */
function poolOf(ask: CallerAsk): {
  key: string;
  answers: PoolAnswer[];
  lines: PoolLine[];
  again: PoolLine[];
} {
  if (ask.family)
    return {
      key: `move.${ask.family.family}`,
      answers: ask.family.answers,
      lines: ask.family.lines,
      again: ask.family.again,
    };
  const p = POOL[ask.kind];
  return { key: ask.kind, answers: p.answers ?? [], lines: p.lines ?? [], again: p.again ?? [] };
}

/**
 * The line this call opens on, never one used before in the game: a first call takes an unused
 * first line; a later call an unused "again" line whose news matches what changed, else one for
 * any change, else an unused first line. Null when the pool is dry: that leader does not call.
 */
function pickLine(
  world: WorldState,
  pool: ReturnType<typeof poolOf>,
  again: boolean,
  news: ReturnType<typeof callNews>,
): { line: PoolLine; usedKey: string } | null {
  const used = world.director.lastUsed;
  const free = (l: PoolLine, second: boolean) =>
    used[`meet:line:${pool.key}:${second ? "again:" : ""}${l.n}`] === undefined;
  const take = (l: PoolLine | undefined, second: boolean) =>
    l ? { line: l, usedKey: `meet:line:${pool.key}:${second ? "again:" : ""}${l.n}` } : null;
  if (again) {
    const matching = pool.again.find((l) => l.news === news && free(l, true));
    if (matching) return take(matching, true);
    const any = pool.again.find((l) => l.news === "any" && free(l, true));
    if (any) return take(any, true);
  }
  return take(
    pool.lines.find((l) => free(l, false)),
    false,
  );
}

/** A leader's call, built from his ask and its pool. */
function callMeeting(
  world: WorldState,
  player: CountryState,
  other: CountryState,
  ask: CallerAsk,
  picked: { line: PoolLine; usedKey: string },
  answers: PoolAnswer[],
  n: number,
): Meeting {
  const line = picked.line;
  const again = picked.usedKey.includes(":again:");
  const fillName = (s: string, tag: string, c?: CountryState) =>
    c
      ? s
          .replaceAll(`{${tag}}`, theName(c.name))
          .replaceAll(`{${tag.toLowerCase()}}`, withArticle(c.name))
      : s;
  const fill = (s: string) =>
    fillName(
      fillName(fillName(s, "Country", other), "Enemy", ask.enemy),
      "Rival",
      ask.rival,
    ).replaceAll("{zone}", ask.zone ? withArticle(ask.zone.name) : "");
  const key = (k: string) =>
    k
      .replace("@caller", other.id)
      .replace("@enemy", ask.enemy?.id ?? "")
      .replace("@rival", ask.rival?.id ?? "")
      .replace("@zone", ask.zone?.id ?? "");
  const who = leaderOf(other);
  const r = `relations:${other.id}`;
  const options: DecisionOption[] = answers.map((a) => ({
    id: a.id,
    label: fill(a.label),
    description: fill(a.description),
    effects: Object.fromEntries(Object.entries(a.effects).map(([k, v]) => [key(k), v])),
    tensionDelta: a.tension,
    actions: (a.actions ?? []).map((x) => ({
      type: x.type as DecisionOption["actions"][number]["type"],
      ...(x.targetCountryId ? { targetCountryId: key(x.targetCountryId) } : {}),
    })),
    backedBy: [],
    you: fill(a.you),
  }));
  options.push({
    ...opt(
      "deputy",
      "Let the foreign ministry take it",
      `${theName(other.name)} notices you did not come to the phone.`,
      { [r]: -1 },
    ),
    you: "Your foreign ministry took the call.",
  });
  return {
    id: `mtg_${world.turn}_${n}`,
    turn: world.turn,
    deadlineTurn: world.turn + 1,
    templateId: "meeting_call",
    urgency: "ROUTINE",
    affectedCountries: [
      other.id,
      ...(ask.enemy ? [ask.enemy.id] : []),
      ...(ask.rival ? [ask.rival.id] : []),
    ],
    defaultOptionId: "deputy",
    kind: "CALL",
    withCountry: other.id,
    speaker: who,
    title: `${player.atWarWith.includes(other.id) ? "Secure line" : "Phone call"}${again ? " again" : ""}: ${who}`,
    situation: `"${fill(line.says)}"`,
    options,
    ask: fill(line.ask),
    askKind: ASK_KIND[ask.kind],
  };
}

/** Note a leader's call: the window and the news of his next call start from here. */
function noteCall(world: WorldState, player: CountryState, other: CountryState): void {
  world.director.lastUsed[`meet:call:${other.id}`] = world.turn;
  world.director.calls ??= {};
  world.director.calls[other.id] = {
    turn: world.turn,
    front: frontWith(world, player, other),
    rel: other.relations[player.id] ?? 0,
    pact: player.alliances.includes(other.id),
  };
}

/**
 * This month's leader's call, at most one (month rules S2, S3): only a leader with an ask of his
 * own calls, never within CALL_WINDOW months of his last call unless something between you
 * changed; the most salient such leader calls (the goals' countries first), varied by the stream.
 */
function leaderCall(
  world: WorldState,
  player: CountryState,
  rng: SeededRandom,
  n: number,
): Meeting | null {
  const goalIds = new Set(
    [...(world.objective?.primary ?? []), ...(world.objective?.bonus ?? [])].flatMap((c) =>
      [c.targetId, c.otherId].filter((x): x is string => !!x),
    ),
  );
  const ranked = world.countries
    .filter((c) => c.id !== player.id && isPresent(c))
    .map((c) => {
      const rel = player.relations[c.id] ?? 0;
      const war = player.atWarWith.includes(c.id) ? 100 : 0;
      const ally = player.alliances.includes(c.id) ? 25 : 0;
      const big = GREAT_POWERS.has(c.id) ? 18 : 0;
      const goal = goalIds.has(c.id) ? 40 : 0;
      return { c, score: Math.abs(rel) * 0.6 + war + ally + big + goal + rng.next() * 25 };
    })
    .sort((a, b) => b.score - a.score || a.c.id.localeCompare(b.c.id));
  for (const { c } of ranked) {
    const ask = askOf(world, player, c);
    if (!ask) continue;
    const last = world.director.calls?.[c.id];
    const news = callNews(world, player, c);
    if (last && world.turn - last.turn < CALL_WINDOW && !news && ask.kind !== "move") continue;
    const pool = poolOf(ask);
    // A second call is one with the same ask as a call he made before: it opens on what changed
    const askedKey = `meet:ask:${c.id}:${pool.key}`;
    const again = world.director.lastUsed[askedKey] !== undefined;
    const picked = pickLine(world, pool, again, news);
    if (!picked) continue;
    world.director.lastUsed[picked.usedKey] = world.turn;
    world.director.lastUsed[askedKey] = world.turn;
    noteCall(world, player, c);
    return callMeeting(world, player, c, ask, picked, pool.answers, n);
  }
  return null;
}

type StaffTopic = {
  key: string;
  urgency: number;
  /** The hot zone's name, for its "You ..." lines. */
  where?: string;
  meeting: Omit<
    Meeting,
    | "id"
    | "turn"
    | "deadlineTurn"
    | "templateId"
    | "urgency"
    | "affectedCountries"
    | "defaultOptionId"
    | "kind"
  >;
};

/** Every staff topic the situation supports, with how pressing it is. */
function staffTopics(world: WorldState, player: CountryState): StaffTopic[] {
  const growth = (player.realGrowth ?? player.growthRate) * 100;
  const war = world.wars.find((w) => w.attackerId === player.id || w.defenderId === player.id);
  // The minister who asked runs it (design review 8.4 c); never "handle"
  const deputyOf = (speaker: string) =>
    opt(
      "deputy",
      `Leave it to your ${speaker}`,
      `Your ${speaker} keeps the course. Nothing changes this month.`,
    );
  const year = Number(world.date.slice(0, 4));
  const topics: StaffTopic[] = [];
  if (war)
    topics.push({
      key: "front",
      urgency: 90,
      meeting: {
        speaker: "Defence Minister",
        title: "Staff meeting: the front",
        ask: "Do you call up more reservists, or ask your allies?",
        situation: `"The front is stretched and the reserves are tired. I need a decision on more troops, or on allies."`,
        options: [
          opt(
            "mobilize",
            "Call up more reservists",
            "More strength at the front, fewer workers at home.",
            { mobilization: 10, approval: -2 },
          ),
          opt(
            "allies",
            "Ask the allies for help",
            "Political capital spent on the phone with friends.",
            { relationsAllies: 3, pc: -1 },
          ),
          opt("hold", "Hold the lines as they are", "No new costs, no new strength.", {}),
          deputyOf("Defence Minister"),
        ],
      },
    });
  topics.push({
    key: "polls",
    urgency: 70 - player.approval,
    meeting: {
      speaker: "Chief of Staff",
      title: "Staff meeting: the polls",
      ask: "Your approval is low: how do you win people back?",
      situation: `"Approval is at ${pct(player.approval)}. The party wants a change of message before it becomes a change of leader."`,
      options: [
        opt(
          "reshuffle",
          "Reshuffle the cabinet",
          "Fresh faces. Some old ones will hold a grudge.",
          { approval: 2, stability: -1, pc: -1 },
        ),
        opt("tour", "Go on a national tour", "Hands shaken, promises made.", { approval: 1 }),
        opt("course", "Hold your course", "Results, not slogans.", {}),
        deputyOf("Chief of Staff"),
      ],
    },
  });
  topics.push({
    key: "economy",
    urgency: (2.5 - growth) * 12,
    meeting: {
      speaker: "Finance Minister",
      title: "Staff meeting: the economy",
      ask: "Do you spend to lift growth, or cut the budget?",
      situation: `"Growth is at ${growth.toFixed(1)}% and the markets want a plan. Stimulus or discipline: I need your call."`,
      options: [
        opt("stimulus", "Announce a stimulus", "Jobs now, debt later.", {
          growth: 0.2,
          approval: 1,
        }),
        opt("austerity", "Tighten the budget", "Markets cheer. Voters do not.", {
          growth: -0.1,
          approval: -3,
          legitimacy: 1,
        }),
        opt("wait", "Wait for the next figures", "Nothing breaks this month.", {}),
        deputyOf("Finance Minister"),
      ],
    },
  });
  topics.push({
    key: "unrest",
    urgency: 70 - player.stability,
    meeting: {
      speaker: "Interior Minister",
      title: "Staff meeting: unrest",
      ask: "Do you talk to the protesters, or clear the squares?",
      situation: `"Three cities had protests this week. Stability is at ${pct(player.stability)}. Do we talk or do we clear the squares?"`,
      options: [
        opt("dialogue", "Open a dialogue", "Slower, but the anger cools.", {
          stability: 2,
          pc: -1,
        }),
        opt("crackdown", "Clear the squares", "Order returns. So do the cameras.", {
          stability: 5,
          approval: -3,
          legitimacy: -3,
        }),
        opt("wait", "Let it burn out", "It might.", { stability: -1 }),
        deputyOf("Interior Minister"),
      ],
    },
  });
  topics.push({
    key: "intel",
    urgency: 22,
    meeting: {
      speaker: "Intelligence Chief",
      title: "Staff meeting: intelligence",
      ask: "Foreign spies are in two ministries: do you arrest them or use them?",
      situation: `"We picked up foreign activity inside two ministries. I can sweep them now, or turn one of their people."`,
      options: [
        opt("sweep", "Sweep the ministries", "Loud, thorough, costly.", { intel: 10, pc: -1 }),
        opt("double", "Turn one of their agents", "Quiet, and useful if it works.", {
          intel: 5,
          relationsRivals: -1,
        }),
        opt("ignore", "Watch and wait", "Knowledge is leverage. So are leaks.", { intel: -3 }),
        deputyOf("Intelligence Chief"),
      ],
    },
  });
  topics.push({
    key: "backchannel",
    urgency: 20,
    meeting: {
      speaker: "Foreign Minister",
      title: "Staff meeting: a back channel",
      ask: "Do you open a secret channel to a rival?",
      situation: `"An old contact offers a quiet channel to one of our rivals. Deniable, cheap, and our allies would hate it if it leaked."`,
      options: [
        opt("open", "Open the channel", "Rivals soften. Allies must never find out.", {
          relationsRivals: 2,
          relationsAllies: -1,
        }),
        opt("allies", "Brief the allies first", "Trust at home in the alliance, no deal.", {
          relationsAllies: 2,
        }),
        opt("refuse", "Refuse", "Nothing gained, nothing risked.", {}),
        deputyOf("Foreign Minister"),
      ],
    },
  });
  topics.push({
    key: "leak",
    urgency: 18,
    meeting: {
      speaker: "Chief of Staff",
      title: "Staff meeting: a leak",
      ask: "A minister is briefing reporters against you: what do you do?",
      situation: `"A minister has been briefing reporters against you. The story runs tomorrow unless we move tonight."`,
      options: [
        opt("fire", "Fire the minister", "A message to the cabinet. A martyr for the press.", {
          legitimacy: 2,
          stability: -1,
        }),
        opt("spin", "Get ahead of the story", "Your version first.", {
          approval: 1,
          legitimacy: -1,
        }),
        opt("ignore", "Let it run", "Stories die. Some do not.", { approval: -1 }),
        deputyOf("Chief of Staff"),
      ],
    },
  });
  // Gaza and the West Bank: a standing item for the governments that carry them
  const gaza = world.hotspots.find((h) => h.id === "GAZA");
  const bank = world.hotspots.find((h) => h.id === "WEST_BANK");
  const zone = gaza ?? bank;
  if (zone && [zone.occupier, zone.people, "EGY", "USA"].includes(player.id)) {
    const hot = Math.max(gaza?.violence ?? 0, bank?.violence ?? 0, (gaza?.humanitarian ?? 0) - 10);
    const where = gaza && bank ? "Gaza and the West Bank" : zone.name;
    const read = [gaza, bank]
      .filter((h) => !!h)
      .map((h) => hotspotSummary(h))
      .join(" ");
    // The Palestinian prime minister's post exists from 2003
    const hotSpeaker =
      player.id === zone.people
        ? year < 2003
          ? "Political Adviser"
          : "Prime Minister"
        : "National Security Adviser";
    // Before the Authority (1994) the money goes to the uprising's committees and the Arab states
    const intifada = year < 1994;
    const options =
      player.id === zone.occupier
        ? [
            opt(
              "tighten",
              "Tighten the lines",
              "More raids and a firmer yellow line. The right applauds.",
              {
                approval: 1,
                ...(gaza ? { "hot:GAZA:violence": 4 } : {}),
                ...(bank ? { "hot:WEST_BANK:violence": 3 } : {}),
              },
            ),
            ...(gaza
              ? [
                  opt(
                    "crossings",
                    "Ease the crossings",
                    "More trucks in. Washington and Cairo notice.",
                    {
                      approval: -1,
                      "hot:GAZA:aid": 8,
                      "hot:GAZA:humanitarian": -3,
                      "relations:USA": 1,
                    },
                  ),
                ]
              : []),
            ...(bank
              ? [
                  opt(
                    "settlers",
                    "Rein in the settlers",
                    "Orders to the army and the police. Your coalition grumbles.",
                    {
                      approval: -1,
                      "hot:WEST_BANK:violence": -5,
                    },
                  ),
                ]
              : []),
            deputyOf(hotSpeaker),
          ]
        : player.id === zone.people
          ? [
              opt(
                "police",
                intifada ? "Fund the popular committees" : "Pay the police first",
                intifada
                  ? "Money for the committees that keep the uprising's streets running."
                  : "Order on the streets before salaries elsewhere.",
                {
                  approval: -1,
                  ...(bank ? { "hot:WEST_BANK:governance": 4 } : {}),
                },
              ),
              opt(
                "strike",
                "Call a general strike",
                "Show the occupation the street. Popular, and costly.",
                {
                  approval: 2,
                  gdp: -0.2,
                  ...(bank ? { "hot:WEST_BANK:violence": 3 } : {}),
                },
              ),
              opt(
                "donors",
                intifada ? "Appeal to the Arab states" : "Appeal to the donors",
                intifada
                  ? "Calls to the Arab capitals for money and aid."
                  : "Calls to Riyadh, Brussels and Tokyo for money and aid.",
                {
                  ...(gaza ? { "hot:GAZA:aid": 5 } : {}),
                  "relations:SAU": 1,
                },
              ),
              deputyOf(hotSpeaker),
            ]
          : [
              opt("aid", "Push more aid through", "Diplomatic capital spent on trucks.", {
                ...(gaza ? { "hot:GAZA:aid": 8, "hot:GAZA:humanitarian": -3 } : {}),
                pc: -1,
              }),
              // The stabilization force is from 2025; before it, the UN relief agency
              opt(
                "force",
                year < 2025 ? "Fund the UN relief agency" : "Back the stabilization force",
                year < 2025
                  ? "Money for schools, clinics and food in the camps."
                  : "Money, trainers and logistics.",
                {
                  ...(gaza ? { "hot:GAZA:governance": 4 } : {}),
                  gdp: -0.05,
                },
              ),
              opt("hold", "Keep the current line", "No new commitments.", {}),
              deputyOf(hotSpeaker),
            ];
    topics.push({
      key: "hotzone",
      where,
      urgency: hot - 5,
      meeting: {
        speaker: hotSpeaker,
        title: `Staff meeting: ${where}`,
        ask:
          player.id === zone.occupier
            ? `Do you tighten control in ${where}, or ease it?`
            : player.id === zone.people
              ? "Where does your money go first this month?"
              : `How much do you do for ${where} this month?`,
        situation: `"${read} I need a line from you for the month."`,
        options,
      },
    });
  }
  return topics;
}

/** Crises a leak or a scandal comes from: the staff's leak topic and the interview answer them. */
const SCANDALS = new Set(["corruption_scandal", "scandal_second_leak"]);

/**
 * Whether each staff topic passed its mark last month (month rules S2), and its measure, larger
 * when worse: a topic held in the last STAFF_WINDOW months is held again only when this measure
 * got 10 points worse since. Read from last month's report (world.turnReport) and the world.
 */
function staffMarks(
  world: WorldState,
  player: CountryState,
): Record<string, { mark: boolean; worse?: number }> {
  const r = world.turnReport;
  const moved = (k: string) => {
    const x = r?.deltas?.[k];
    return x ? x.after - x.before : 0;
  };
  const war = world.wars.find((w) => w.attackerId === player.id || w.defenderId === player.id);
  const front = war ? (war.attackerId === player.id ? war.frontline : 100 - war.frontline) : 50;
  const frontFell = (r?.wars ?? []).some((w) => !w.ended && w.frontAfter - w.frontBefore <= -5);
  const approvalNeed = [...(world.objective?.primary ?? []), ...(world.objective?.bonus ?? [])]
    .filter((c) => c.kind === "STAT_MIN" && (c.stat ?? "approval") === "approval")
    .map((c) => c.min ?? 50);
  const growth = (player.realGrowth ?? player.growthRate) * 100;
  const then = world.chronicle?.series.find((s) => s.turn === world.turn - 4);
  const rivals = (player.history?.historicalRivals ?? [])
    .map((id) => world.countries.find((c) => c.id === id))
    .filter((c): c is CountryState => !!c && isPresent(c))
    .filter(
      (c) =>
        (player.relations[c.id] ?? 0) <= -40 &&
        world.turn - (world.director.calls?.[c.id]?.turn ?? -99) >= 6,
    );
  const hotRose = (r?.hot ?? []).some((h) => h.metric === "violence" && h.after > h.before);
  return {
    front: { mark: !!war && (frontFell || front < 45), worse: -front },
    polls: {
      mark:
        player.approval < 45 ||
        approvalNeed.some((need) => Math.abs(player.approval - need) <= 5) ||
        moved("approval") <= -4,
      worse: -player.approval,
    },
    economy: {
      mark: growth < 1 || (!!then && growth <= then.realGrowth * 100 - 1),
      worse: -growth,
    },
    unrest: { mark: player.stability < 50 || moved("stability") <= -5, worse: -player.stability },
    intel: { mark: (r?.causes ?? []).some((c) => c.startsWith("Foreign covert")) },
    backchannel: { mark: rivals.length > 0 },
    leak: {
      mark:
        (r?.decisions ?? []).some((d) => SCANDALS.has(d.templateId ?? "")) ||
        (r?.orders ?? []).some((o) => /^INTEL_/.test(o.type ?? "") && o.status === "FAILED"),
    },
    hotzone: {
      mark: hotRose,
      worse: Math.max(...world.hotspots.map((h) => h.violence), 0),
    },
  };
}

/**
 * The month's staff meeting, or null (month rules S2): the most pressing topic that passed its
 * mark, not held in the last STAFF_WINDOW months unless its measure got 10 points worse since.
 */
function staffMeeting(world: WorldState, player: CountryState, n: number): Meeting | null {
  const used = world.director.lastUsed;
  const marks = staffMarks(world, player);
  const topic = staffTopics(world, player)
    .filter((t) => {
      const m = marks[t.key];
      if (!m?.mark) return false;
      const last = used[`meet:staff:${t.key}`];
      if (last === undefined || world.turn - last >= STAFF_WINDOW) return true;
      const was = used[`meet:staff:${t.key}:worse`];
      return m.worse !== undefined && was !== undefined && m.worse - was >= 10;
    })
    .sort((a, b) => b.urgency - a.urgency)[0];
  if (!topic) return null;
  used[`meet:staff:${topic.key}`] = world.turn;
  const worse = marks[topic.key]?.worse;
  if (worse !== undefined) used[`meet:staff:${topic.key}:worse`] = Math.round(worse * 10) / 10;
  const speaker = topic.meeting.speaker ?? "staff";
  applyYou(
    topic.meeting.options,
    linesFor(
      `staff:${topic.key}`,
      topic.meeting.options.map((o) => o.id),
      Number(world.date.slice(0, 4)),
    ),
    { where: topic.where },
    [],
    fillYou(MINISTER_YOU.STAFF, { speaker }),
  );
  return {
    ...topic.meeting,
    id: `mtg_${world.turn}_${n}`,
    turn: world.turn,
    deadlineTurn: world.turn + 1,
    templateId: "meeting_staff",
    urgency: "ROUTINE",
    affectedCountries: [],
    defaultOptionId: "deputy",
    kind: "STAFF",
  };
}

function visitMeeting(
  world: WorldState,
  player: CountryState,
  other: CountryState,
  n: number,
): Meeting {
  const r = `relations:${other.id}`;
  return {
    id: `mtg_${world.turn}_${n}`,
    turn: world.turn,
    deadlineTurn: world.turn + 1,
    templateId: "meeting_visit",
    urgency: "ROUTINE",
    affectedCountries: [other.id],
    defaultOptionId: "deputy",
    kind: "VISIT",
    withCountry: other.id,
    speaker: leaderOf(other),
    title: `State visit: ${leaderOf(other)}`,
    ask: `The leader of ${withArticle(other.name)} wants to visit: how do you receive them?`,
    situation: `${leaderOf(other)} would like to visit ${player.name} this month. The protocol office needs an answer.`,
    options: [
      opt("state", "Full state visit", "Honour guard, banquet, joint statement.", {
        [r]: 6,
        pc: -1,
      }),
      opt("working", "A working lunch", "Business, no ceremony.", { [r]: 3 }),
      opt(
        "decline",
        "Decline this month",
        "Your calendar is full. They will read it as a message.",
        { [r]: -3 },
      ),
      opt("deputy", "Let the foreign minister host", "Polite, forgettable.", { [r]: -1 }),
    ],
  };
}

function pressMeeting(world: WorldState, player: CountryState, n: number): Meeting {
  const story =
    world.newspaper.find((s) => s.relatedCountries.includes(player.id)) ?? world.newspaper[0];
  const topic = story ? `"${story.headline}"` : "the state of the country";
  return {
    id: `mtg_${world.turn}_${n}`,
    turn: world.turn,
    deadlineTurn: world.turn + 1,
    templateId: "meeting_press",
    urgency: "ROUTINE",
    affectedCountries: story?.relatedCountries.slice(0, 2) ?? [],
    defaultOptionId: "deputy",
    kind: "PRESS",
    speaker: "Prime-time interview",
    title: "Interview: the evening news",
    ask: "The anchor asks if you are in control: how do you answer?",
    situation: `The anchor opens with ${topic}. "The country wants to know: are you in control?"`,
    options: [
      opt("confident", "Project confidence", "Strong on camera. Hostages to fortune.", {
        approval: 1,
        legitimacy: -1,
      }),
      opt("candid", "Be candid about the risks", "Respected, if not loved.", {
        legitimacy: 1,
        approval: -1,
      }),
      opt("attack", "Blame your opponents", "Your base loves it. Everyone else tunes out.", {
        approval: 1,
        stability: -1,
      }),
      opt("deputy", "Send a spokesperson", "No headlines, good or bad."),
    ],
  };
}
/**
 * Next month's calendar (month rules S2): the emergency meetings a shock demands, at most one
 * leader's call (none beside an emergency call), a staff meeting only when a topic passes its
 * mark, and an interview or a state visit only when something calls for one. Everything it
 * holds is new by construction: windows per caller, topic, interview and visit.
 */
export function generateAgenda(world: WorldState): Meeting[] {
  const player = world.countries.find((c) => c.id === world.playerCountryId);
  if (!player) return [];
  const rng = new SeededRandom(combineSeed(world.seed, 900_001 + world.turn));
  // A world-changing event last month comes first: the emergency meetings it demands
  const out: Meeting[] = emergencyMeetings(world, player);
  // An emergency call counts as that leader's call: his window starts here
  for (const m of out) {
    const caller = m.kind === "CALL" ? world.countries.find((c) => c.id === m.withCountry) : null;
    if (caller) noteCall(world, player, caller);
  }
  if (!out.some((m) => m.kind === "CALL")) {
    const call = leaderCall(world, player, rng, out.length);
    if (call) out.push(call);
  }
  const staff = staffMeeting(world, player, out.length);
  if (staff) out.push(staff);
  const visit = visitFor(world, player);
  if (visit) {
    world.director.lastUsed["meet:visit"] = world.turn;
    out.push(visitMeeting(world, player, visit, out.length));
  } else if (interviewDue(world)) {
    world.director.lastUsed["meet:press"] = world.turn;
    out.push(pressMeeting(world, player, out.length));
  }
  for (const m of out) meetingLines(world, m);
  return out;
}

const EMERGENCY_KEYS: Record<string, string[]> = {
  STAFF: [
    "war_cabinet:day_one",
    "emergency:ally_lost",
    "emergency:collapse",
    "emergency:regime_change",
    "emergency:day_after",
    "emergency:hit",
    "emergency:nuclear_used",
  ],
  CALL: ["call:war_power", "call:ally_lost", "call:after_nuclear"],
};

/**
 * The "You ..." lines of a visit, an interview and the emergency meetings (the calls by ask and
 * the staff meetings carry theirs): an emergency's key is the one whose answers cover its own;
 * {other}, {target} and {by} are the countries it concerns, {partner} the one the partner
 * answer courts, and the deputy's line is the minister's (MINISTER_YOU).
 */
function meetingLines(world: WorldState, m: Meeting): void {
  if (m.kind === "CALL" && m.urgency !== "URGENT") return; // a call by ask has its lines
  if (m.kind === "STAFF" && m.urgency !== "URGENT") return; // a staff meeting has its lines
  const year = Number(world.date.slice(0, 4));
  const ids = m.options.map((o) => o.id);
  const keys =
    m.kind === "VISIT"
      ? ["visit"]
      : m.kind === "PRESS"
        ? ["press"]
        : (EMERGENCY_KEYS[m.kind] ?? []);
  const key = keys.find((k) => linesFor(k, ids, year));
  if (!key) return;
  const nameOf = (id?: string) => {
    const c = world.countries.find((x) => x.id === id);
    return c ? withArticle(c.name) : undefined;
  };
  const [first, second] = m.affectedCountries;
  const other = world.countries.find((c) => c.id === first);
  const courted = Object.keys(m.options.find((o) => o.id === "partner")?.effects ?? {})
    .find((k) => k.startsWith("relations:"))
    ?.slice("relations:".length);
  const vars = {
    leader: m.speaker,
    speaker: m.speaker,
    other: nameOf(first),
    otherLeader: other ? leaderOf(other) : undefined,
    target: key === "emergency:nuclear_used" ? nameOf(second) : nameOf(first),
    by: nameOf(first),
    partner: nameOf(courted),
  };
  // Far from a collapse the first answer raises readiness instead of sealing a border
  const far = key === "emergency:collapse" && m.speaker !== "Interior Minister";
  const minister =
    MINISTER_YOU[key] ?? MINISTER_YOU[key.split(":").slice(0, 2).join(":")] ?? MINISTER_YOU[m.kind];
  applyYou(m.options, linesFor(key, ids, year), vars, far ? ["far"] : [], fillYou(minister, vars));
}

/**
 * The friend who visits, or null: one whose view of you crossed 60 upward last month, else a
 * pact partner of the last two months; never within VISIT_WINDOW months of the last visit.
 */
function visitFor(world: WorldState, player: CountryState): CountryState | null {
  if (world.turn - (world.director.lastUsed["meet:visit"] ?? -99) < VISIT_WINDOW) return null;
  const ok = (c?: CountryState): c is CountryState =>
    !!c && c.id !== player.id && isPresent(c) && !player.atWarWith.includes(c.id);
  const crossed = (world.turnReport?.relations ?? [])
    .filter((r) => r.before < 60 && r.after >= 60)
    .sort((a, b) => b.after - a.after)
    .map((r) => world.countries.find((c) => c.id === r.id))
    .find(ok);
  if (crossed) return crossed;
  const pact = (world.chronicle?.moments ?? [])
    .filter((m) => m.kind === "PACT" && m.with && world.turn - m.turn <= 2)
    .map((m) => world.countries.find((c) => c.id === m.with))
    .find((c) => ok(c) && player.alliances.includes(c.id));
  return pact ?? null;
}

/**
 * Whether there is something to answer for on air: your own move led last month's paper,
 * approval moved 5 or more, or a scandal crisis was resolved; never within PRESS_WINDOW months.
 */
function interviewDue(world: WorldState): boolean {
  if (world.turn - (world.director.lastUsed["meet:press"] ?? -99) < PRESS_WINDOW) return false;
  const r = world.turnReport;
  if (!r) return false;
  const approval = r.deltas?.approval;
  return (
    (!!r.highlight && r.highlight.ref !== "war") ||
    (!!approval && Math.abs(approval.after - approval.before) >= 5) ||
    r.decisions.some((d) => SCANDALS.has(d.templateId ?? ""))
  );
}

/**
 * Shocks from last month (director.shocks) that the player must answer in person: the cabinet
 * convenes and the world's capitals call. Built from what actually happened, so the story
 * follows the player's actions.
 */
function emergencyMeetings(world: WorldState, player: CountryState): Meeting[] {
  const out: Meeting[] = [];
  // Gravest first: a nuclear strike, a new war, a lost ally, a collapsed state, a regime change
  const GRAVITY: Record<string, number> = {
    NUCLEAR_STRIKE: 5,
    WAR_START: 4,
    ALLY_LOST: 3,
    COLLAPSE: 2,
    REGIME_CHANGE: 1,
  };
  const recent = world.director.shocks
    .filter((s) => world.turn - s.turn <= 1 && world.turn - s.turn >= 0)
    .sort((a, b) => (GRAVITY[b.kind] ?? 0) - (GRAVITY[a.kind] ?? 0));
  const base = (n: number, kind: Meeting["kind"], templateId: string) => ({
    id: `mtg_${world.turn}_e${n}`,
    turn: world.turn,
    deadlineTurn: world.turn + 1,
    templateId,
    urgency: "URGENT" as const,
    defaultOptionId: "deputy",
    kind,
  });
  const name = (id?: string) => world.countries.find((c) => c.id === id)?.name ?? "the target";
  for (const s of recent) {
    if (out.length >= 2) break;
    if (s.kind === "WAR_START" && (s.by === player.id || s.target === player.id)) {
      const enemyId = s.by === player.id ? s.target : s.by;
      const enemy = world.countries.find((c) => c.id === enemyId);
      if (!enemy) continue;
      const attacking = s.by === player.id;
      out.push({
        ...base(out.length, "STAFF", "meeting_staff"),
        affectedCountries: [enemy.id],
        speaker: "Defence Minister",
        title: "War cabinet: day one",
        ask: "The war has begun: how far do you take it?",
        // A war with no ground front is fought by air and sea: no lines crossed, no units holding
        situation:
          sharesLandBorder(player.id, enemy.id) === true
            ? attacking
              ? `"Our forces are across the line into ${enemy.name}. The first hours went to plan. Now you decide how far this goes."`
              : `"${enemy.name} has attacked us. Our forward units are holding, barely. The country wants to hear from you and the generals want orders."`
            : attacking
              ? `"Our first strikes on ${enemy.name} went to plan. Now you decide how far this goes."`
              : `"${enemy.name} has struck us. Our air defences are holding, barely. The country wants to hear from you and the generals want orders."`,
        options: [
          opt(
            "total",
            "Full mobilization",
            "Every reservist, every factory. Total war footing.",
            { mobilization: 20, approval: 2, growth: -0.3 },
            3,
          ),
          opt(
            "limited",
            "Limited aims, keep the door to talks open",
            "A war you can end.",
            { [`relations:${enemy.id}`]: 4, approval: -1 },
            -3,
          ),
          opt(
            "allies",
            "Call in the allies",
            "Political capital spent on the phone; friends answer.",
            {
              relationsAllies: 4,
              pc: -1,
            },
          ),
          opt("deputy", "Let the general staff run it", "The war runs without a political line."),
        ],
      });
      const power = strongest(world, [player.id, enemy.id]);
      if (power && out.length < 2) {
        const r = `relations:${power.id}`;
        out.push({
          ...base(out.length, "CALL", "meeting_call"),
          affectedCountries: [power.id, enemy.id],
          withCountry: power.id,
          speaker: leaderOf(power),
          title: `Phone call: ${leaderOf(power)}`,
          ask: `${theName(power.name)} calls about your war: what do you tell them?`,
          situation: attacking
            ? `"You started this. End it before it spreads, or do not expect us to stand aside."`
            : `"We saw what ${enemy.name} did. Tell us what you need, and what you will not do."`,
          options: attacking
            ? [
                opt(
                  "assure",
                  "Assure them the war has limited aims",
                  "Buys patience, not approval.",
                  { [r]: 5 },
                  -2,
                ),
                opt(
                  "brush",
                  "Tell them it is none of their business",
                  "They may make it their business.",
                  { [r]: -6, approval: 1 },
                  2,
                ),
                opt("deputy", "Let the foreign minister call back", "Noted, and not forgotten.", {
                  [r]: -2,
                }),
              ]
            : [
                opt(
                  "ask",
                  "Ask for weapons and sanctions on the aggressor",
                  "Help comes with expectations.",
                  { [r]: 4, [`relations:${enemy.id}`]: -3 },
                ),
                opt(
                  "restraint",
                  "Promise restraint in return for diplomatic support",
                  "The world remembers who was attacked.",
                  { [r]: 7, legitimacy: 2 },
                  -2,
                ),
                opt("deputy", "Let the foreign minister call back", "Help may come slower.", {
                  [r]: -1,
                }),
              ],
        });
      }
      continue;
    }
    const other = world.countries.find((c) => c.id === s.target);
    if (s.kind === "ALLY_LOST" && other) {
      const r = `relations:${other.id}`;
      const why = other.collapsed
        ? `${other.name} has collapsed, and our pact went down with its government`
        : player.atWarWith.includes(other.id)
          ? `we are now at war with ${other.name}, our own ally`
          : `${other.name} has walked away from our defence pact`;
      const partner = world.countries
        .filter(
          (c) =>
            c.id !== player.id &&
            c.id !== other.id &&
            !player.alliances.includes(c.id) &&
            !player.atWarWith.includes(c.id) &&
            isPresent(c),
        )
        .sort((a, b) => (player.relations[b.id] ?? 0) - (player.relations[a.id] ?? 0))[0];
      out.push({
        ...base(out.length, "STAFF", "meeting_staff"),
        affectedCountries: [other.id],
        speaker: "Foreign Minister",
        title: `Emergency cabinet: we have lost ${other.name}`,
        ask: "Your ally is gone: how do you steady your partners?",
        situation: `"${why.charAt(0).toUpperCase()}${why.slice(1)}. Every partner we have left is asking whether they are next."`,
        options: [
          opt(
            "reassure",
            "Reassure the remaining allies",
            "Calls to every capital: our word still holds.",
            { relationsAllies: 4, pc: -1 },
          ),
          ...(partner
            ? [
                opt(
                  "partner",
                  `Court ${partner.name} as a new partner`,
                  "Fill the gap before a rival does.",
                  { [`relations:${partner.id}`]: 6 },
                ),
              ]
            : []),
          opt("alone", "We stand on our own", "Rearm and rely on no one.", {
            mobilization: 6,
            approval: 1,
            relationsAllies: -2,
          }),
          opt("deputy", "Let the ministry draft a statement", "Partners notice the silence.", {
            relationsAllies: -1,
          }),
        ],
      });
      if (!other.collapsed && !player.atWarWith.includes(other.id) && out.length < 2)
        out.push({
          ...base(out.length, "CALL", "meeting_call"),
          affectedCountries: [other.id],
          withCountry: other.id,
          speaker: leaderOf(other),
          title: `Phone call: ${leaderOf(other)}`,
          ask: "Your former ally calls to stay friends: do you agree?",
          situation: `"The pact is over, but our countries do not have to be enemies. I wanted you to hear that from me."`,
          options: [
            opt("open", "Keep the door open", "Former allies, future partners.", { [r]: 5 }),
            opt(
              "blame",
              "Tell them they will regret it",
              "Satisfying, and remembered.",
              { [r]: -6, approval: 1 },
              1,
            ),
            opt("deputy", "Do not take the call", "A cold shoulder.", { [r]: -3 }),
          ],
        });
      continue;
    }
    if (s.kind === "COLLAPSE" && other) {
      const neighbour = sharesLandBorder(other.id, player.id) === true;
      out.push({
        ...base(out.length, "STAFF", "meeting_staff"),
        affectedCountries: [other.id],
        speaker: neighbour ? "Interior Minister" : "Defence Minister",
        title: `Emergency cabinet: ${other.name} has collapsed`,
        ask: `${theName(other.name)} has collapsed: what do you do first?`,
        situation: neighbour
          ? `"There is no government left in ${other.name}. Armed factions, unguarded weapons depots, and a column of refugees already at our border."`
          : `"${other.name} has no functioning government. Militias are carving it up and its arsenal is up for grabs."`,
        options: [
          opt(
            "border",
            neighbour ? "Seal the border" : "Raise readiness",
            "Security first. The images will be hard to watch.",
            { mobilization: 8, stability: 2, legitimacy: -1 },
          ),
          opt(
            "corridor",
            "Open a humanitarian corridor",
            "Costs capital and stability, earns the world's respect.",
            { pc: -1, legitimacy: 2, stability: neighbour ? -2 : 0, relationsAllies: 2 },
          ),
          opt(
            "secure",
            "Send a team to secure the weapons",
            "Risky, quiet, and vital if it works.",
            { intel: 6, pc: -1 },
            1,
          ),
          opt("deputy", "Monitor the situation", "Let others move first."),
        ],
      });
      continue;
    }
    if (s.kind === "REGIME_CHANGE" && other) {
      const r = `relations:${other.id}`;
      const how =
        s.by === "COUP"
          ? "a military coup"
          : s.by === "REVOLUTION"
            ? "a revolution"
            : s.by === "ASSASSINATION"
              ? "an assassination"
              : "a foreign-backed takeover";
      const wasAlly = player.alliances.includes(other.id);
      out.push({
        ...base(out.length, "STAFF", "meeting_staff"),
        affectedCountries: [other.id],
        speaker: "Intelligence Chief",
        title: `Emergency cabinet: power changes hands in ${other.name}`,
        ask: `Do you recognise ${other.leader.name} as the new leader of ${withArticle(other.name)}?`,
        situation: `"${leaderOf(other)} has taken power in ${other.name} after ${how}. ${wasAlly ? "Our pact with them is suddenly in question." : "Everyone is waiting to see whether we recognise them."}"`,
        options: [
          opt(
            "recognise",
            `Recognise ${other.leader.name}`,
            "Pragmatic. Democrats at home will object.",
            { [r]: 8, legitimacy: -1 },
          ),
          opt("condemn", "Condemn and suspend aid", "Principled, and it closes a door.", {
            [r]: -8,
            approval: 1,
            legitimacy: 1,
          }),
          opt(
            "channel",
            "Open a quiet channel, say nothing in public",
            "Keep options on both sides.",
            { [r]: 3, intel: 3 },
          ),
          opt(
            "deputy",
            "Wait for the dust to settle",
            "Someone else will shape the new regime first.",
          ),
        ],
      });
      continue;
    }
    if (s.kind !== "NUCLEAR_STRIKE") continue;
    const target = world.countries.find((c) => c.id === s.target);
    if (s.by === player.id && target) {
      const t = `relations:${target.id}`;
      out.push({
        ...base(out.length, "STAFF", "meeting_staff"),
        affectedCountries: [target.id],
        speaker: "Chief of Staff",
        title: "Emergency cabinet: the day after",
        ask: "The world saw your nuclear strike: what do you say now?",
        situation: `"The images from ${target.name} are on every screen in the world. Our allies are asking whether you will do it again. We need a line, today."`,
        options: [
          opt(
            "pledge",
            "Pledge no further use",
            "Allies breathe again. Hardliners call it weakness.",
            { relationsAllies: 6, approval: -2 },
            -12,
          ),
          opt(
            "aid",
            `Send humanitarian aid to ${target.name}`,
            "Field hospitals and iodine. It will not undo it, but it is noticed.",
            { [t]: 10, legitimacy: 2, pc: -1 },
            -6,
          ),
          opt(
            "open",
            "Keep every option open",
            "Deterrence through fear. The world believes you.",
            { relationsAllies: -5, approval: 1 },
            6,
          ),
          opt(
            "deputy",
            "Let the spokesperson speak for you",
            "Silence, read as defiance.",
            { relationsAllies: -2 },
            2,
          ),
        ],
      });
      const power = strongest(world, [player.id, target.id]);
      if (power) {
        const r = `relations:${power.id}`;
        out.push({
          ...base(out.length, "CALL", "meeting_call"),
          affectedCountries: [power.id, target.id],
          withCountry: power.id,
          speaker: leaderOf(power),
          title: `Secure line: ${leaderOf(power)}`,
          ask: `${theName(power.name)} demands a ceasefire and inspectors: do you agree?`,
          situation: `"You have crossed a line no one has crossed in eighty years. The Security Council meets tonight. Agree to a ceasefire and inspectors, or face the consequences."`,
          options: [
            opt(
              "ceasefire",
              "Agree to a ceasefire and inspectors",
              "The war stops. So does your freedom of action.",
              { [r]: 10, [t]: 8, approval: -2, [`ceasefire:${target.id}`]: 1 },
              -10,
            ),
            opt("talks", "Offer talks, no inspectors", "Half a step back.", { [r]: 3 }, -3),
            opt(
              "defy",
              "Refuse: this is our war",
              "The pariah's path.",
              { [r]: -12, approval: 1 },
              8,
            ),
            opt("deputy", "Do not take the call", "Read as contempt.", { [r]: -6 }, 4),
          ],
        });
      }
    } else if (s.target === player.id) {
      const by = world.countries.find((c) => c.id === s.by);
      out.push({
        ...base(out.length, "STAFF", "meeting_staff"),
        affectedCountries: by ? [by.id] : [],
        speaker: "Interior Minister",
        title: "Emergency cabinet: we have been hit",
        ask: "A nuclear weapon hit your country: what do you do?",
        situation: `"Casualty figures are still climbing. The hospitals in the blast zone are gone. The country is looking to you."`,
        options: [
          opt(
            "evacuate",
            "Evacuate and appeal for international aid",
            "Allies send planes. The nation sees you lead.",
            { relationsAllies: 6, stability: 4, pc: -1 },
          ),
          opt(
            "rally",
            "Address the nation: we will endure",
            "Grief turns into resolve.",
            { approval: 5, stability: 2 },
            3,
          ),
          opt(
            "peace",
            `Sue for peace with ${name(s.by)}`,
            "Stop the next one. Some will call it surrender.",
            {
              approval: -4,
              ...(by ? { [`relations:${by.id}`]: 6, [`ceasefire:${by.id}`]: 1 } : {}),
            },
            -8,
          ),
          opt("deputy", "Let the ministries cope", "The country notices who is missing.", {
            stability: -3,
          }),
        ],
      });
    } else {
      out.push({
        ...base(out.length, "STAFF", "meeting_staff"),
        affectedCountries: [s.by ?? "", s.target ?? ""].filter(Boolean),
        speaker: "Defence Minister",
        title: "Emergency cabinet: a nuclear weapon has been used",
        ask: "A nuclear weapon was used: where do you stand?",
        situation: `"${name(s.by)} has struck ${name(s.target)}. Fallout is drifting, markets are in free fall, and everyone is asking where we stand."`,
        options: [
          opt(
            "alert",
            "Raise the alert level",
            "Readiness reassures the public and alarms the neighbours.",
            { mobilization: 10, approval: 1 },
            2,
          ),
          opt(
            "sanctions",
            `Lead the call for sanctions on ${name(s.by)}`,
            "The moral high ground, and an enemy.",
            { ...(s.by ? { [`relations:${s.by}`]: -10 } : {}), approval: 2, legitimacy: 1 },
          ),
          opt("aid", `Send aid to ${name(s.target)}`, "Costs capital, earns gratitude.", {
            ...(s.target ? { [`relations:${s.target}`]: 8 } : {}),
            pc: -1,
          }),
          opt("deputy", "Wait and watch", "Others will decide the response."),
        ],
      });
    }
  }
  return out;
}
