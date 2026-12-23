import { describe, expect, it } from "vitest";
import { generateDeterministicIntents } from "../../src/agents/fallback.js";
import { createDataLoader } from "../../src/core/data-loader.js";
import { CALL_WINDOW, generateAgenda, MEETING_SLOTS, PRESS_WINDOW, STAFF_WINDOW, VISIT_WINDOW } from "../../src/core/meetings.js";
import { TurnEngine } from "../../src/core/turn.js";
import type { Meeting, WorldState } from "../../src/core/types.js";
import { CONTROL_SEEDS, playControl } from "../fixtures/control.js";

const loader = createDataLoader();
const step = (w: WorldState, choices: Array<{ decisionId: string; optionId: string }> = []) =>
  new TurnEngine().executeTurn(w, [], generateDeterministicIntents(w), choices).newState;

describe("the leader's calendar", () => {
  it("opens a session with at most one leader's call, and every meeting's default is one of its answers", () => {
    const w = loader.newGame({ scenarioId: "2026", playerCountryId: "USA", seed: 5, mode: "TERM" });
    expect(w.agenda.length).toBeGreaterThanOrEqual(1);
    expect(w.agenda.filter((m) => m.kind === "CALL").length).toBeLessThanOrEqual(1);
    for (const m of w.agenda) expect(m.options.some((o) => o.id === m.defaultOptionId)).toBe(true);
  });

  it("applies the answer you give a leader on the phone", () => {
    const w = loader.newGame({ scenarioId: "2026", playerCountryId: "USA", seed: 5, mode: "TERM" });
    const call = w.agenda.find((m) => m.kind === "CALL");
    if (!call?.withCountry) throw new Error("no call");
    const best = call.options.reduce((a, b) =>
      (b.effects[`relations:${call.withCountry}`] ?? 0) > (a.effects[`relations:${call.withCountry}`] ?? 0) ? b : a,
    );
    const answered = step(w, [{ decisionId: call.id, optionId: best.id }]);
    const ignored = step(w);
    const me = (x: WorldState) => x.countries.find((c) => c.id === "USA");
    expect(me(answered)?.relations[call.withCountry]).toBeGreaterThan(me(ignored)?.relations[call.withCountry] ?? 0);
    expect(answered.turnReport?.decisions.some((d) => d.title === call.title && !/did not attend/.test(d.choice))).toBe(true);
    expect(ignored.turnReport?.decisions.some((d) => d.title === call.title && /did not attend/.test(d.choice))).toBe(true);
  });

  it("lets you attend only a few meetings in person; the rest go to a deputy", () => {
    const w = loader.newGame({ scenarioId: "2026", playerCountryId: "DEU", seed: 9, mode: "TERM" });
    // The calendar seldom holds more than three meetings now (month rules S2): fill it past the
    // limit with copies so the limit is what is tested
    const first = w.agenda[0];
    if (!first) throw new Error("no meeting");
    for (let i = 0; w.agenda.length < MEETING_SLOTS + 2; i++) w.agenda.push({ ...structuredClone(first), id: `mtg_copy_${i}` });
    const all = w.agenda.map((m) => ({ decisionId: m.id, optionId: m.options[0].id }));
    const next = step(w, all);
    const inPerson = next.turnReport?.decisions.filter((d) => d.templateId?.startsWith("meeting_") && !/did not attend/.test(d.choice)) ?? [];
    expect(inPerson.length).toBe(MEETING_SLOTS);
    for (const m of next.agenda) expect(m.turn).toBe(next.turn);
  });

  it("is deterministic", () => {
    const run = () => {
      let w = loader.newGame({ scenarioId: "2026", playerCountryId: "UKR", seed: 3, mode: "TERM" });
      for (let i = 0; i < 4; i++) w = step(w, w.agenda.slice(0, 2).map((m) => ({ decisionId: m.id, optionId: m.options[0].id })));
      return JSON.stringify(w.agenda);
    };
    expect(run()).toBe(run());
  });
});

/**
 * The month's rules S2 and S3, played: the control seeds, Choose all recommended, 24 months. The
 * worlds are the ones each calendar was built on (the new game, then each month's result).
 */
describe("the calendar generates less, and every call asks for something (month rules S2, S3)", () => {
  const games = CONTROL_SEEDS.map((code) => {
    const g = playControl(code, "staff", 24);
    return { code, worlds: [g.months[0].before, ...g.months.map((m) => m.after)].filter((w) => !w.gameOver) };
  });
  const isLeaderCall = (m: Meeting) => m.kind === "CALL" && !!m.askKind;

  it("at most one leader's call a month, none beside an emergency call; every call is recorded", () => {
    let calls = 0;
    for (const { code, worlds } of games)
      for (const w of worlds) {
        const where = `${code} m${w.turn}`;
        const leader = w.agenda.filter(isLeaderCall);
        const emergencyCall = w.agenda.some((m) => m.kind === "CALL" && m.urgency === "URGENT");
        expect(leader.length, where).toBeLessThanOrEqual(emergencyCall ? 0 : 1);
        calls += leader.length;
        // Every call, an emergency call too, starts that leader's window; nobody else is marked
        for (const m of w.agenda.filter((x) => x.kind === "CALL"))
          expect(w.director.calls[m.withCountry ?? ""]?.turn, `${where} ${m.title}`).toBe(w.turn);
        const marked = Object.entries(w.director.lastUsed).filter(([k, v]) => k.startsWith("meet:call:") && v === w.turn);
        for (const [k] of marked)
          expect(w.agenda.some((m) => m.kind === "CALL" && m.withCountry === k.slice(10)), `${where} ${k}`).toBe(true);
      }
    expect(calls).toBeGreaterThan(games.length * 6);
  });

  it("every leader's call names its ask: three answers with their result lines, and the free deputy", () => {
    const kinds = new Set<string>();
    for (const { code, worlds } of games)
      for (const w of worlds)
        for (const m of w.agenda.filter(isLeaderCall)) {
          const where = `${code} m${w.turn} ${m.title}`;
          kinds.add(m.askKind ?? "");
          expect(m.ask, where).toMatch(/\?$/);
          expect(m.options.map((o) => o.id).at(-1), where).toBe("deputy");
          expect(m.defaultOptionId, where).toBe("deputy");
          const deputy = m.options.find((o) => o.id === "deputy");
          expect(deputy?.effects.pc ?? 0, where).toBe(0);
          for (const o of m.options.filter((x) => x.id !== "deputy")) {
            expect(o.you, `${where} ${o.id}`).toMatch(/^You .+\.$/);
            expect(`${o.you} ${o.label} ${o.description} ${m.ask} ${m.situation}`, where).not.toMatch(/[{}@]/);
          }
          expect(m.options.length, where).toBe(4);
        }
    // Most kinds of ask come up on the control seeds
    expect(kinds.size).toBeGreaterThanOrEqual(5);
  });

  it("a leader calls again within six months only when something changed or about your move", () => {
    for (const { code, worlds } of games) {
      const last = new Map<string, { turn: number; rel: number; front?: number; pact: boolean }>();
      for (const w of worlds) {
        const me = w.countries.find((c) => c.id === w.playerCountryId);
        if (!me) continue;
        for (const m of w.agenda.filter((x) => x.kind === "CALL")) {
          const other = w.countries.find((c) => c.id === m.withCountry);
          if (!other) continue;
          const war = w.wars.find((x) => [x.attackerId, x.defenderId].includes(me.id) && [x.attackerId, x.defenderId].includes(other.id));
          const now = {
            turn: w.turn,
            rel: other.relations[me.id] ?? 0,
            front: war ? (war.attackerId === me.id ? war.frontline : 100 - war.frontline) : undefined,
            pact: me.alliances.includes(other.id),
          };
          const was = last.get(other.id);
          if (isLeaderCall(m) && was && w.turn - was.turn < CALL_WINDOW && m.askKind !== "YOUR_MOVE") {
            const changed =
              Math.abs(now.rel - was.rel) >= 15 ||
              (now.front === undefined) !== (was.front === undefined) ||
              (now.front !== undefined && was.front !== undefined && Math.abs(now.front - was.front) >= 8) ||
              now.pact !== was.pact;
            expect(changed, `${code} m${w.turn} ${m.title}: called at m${was.turn}`).toBe(true);
          }
          last.set(other.id, now);
        }
      }
    }
  });

  it("the staff meet only on a topic past its mark: a calm month has no staff meeting", () => {
    const w = loader.newGame({ scenarioId: "2026", playerCountryId: "DEU", seed: 9, mode: "TERM" });
    const me = w.countries.find((c) => c.id === "DEU");
    if (!me) throw new Error("no player");
    Object.assign(me, { approval: 60, stability: 70, growthRate: 0.03, realGrowth: 0.03, atWarWith: [] });
    me.history = { ...(me.history ?? {}), historicalRivals: [] } as typeof me.history;
    w.wars = w.wars.filter((x) => x.attackerId !== "DEU" && x.defenderId !== "DEU");
    w.objective = null;
    w.turnReport = null;
    expect(generateAgenda(structuredClone(w)).filter((m) => m.kind === "STAFF")).toEqual([]);
    me.approval = 40;
    expect(generateAgenda(structuredClone(w)).find((m) => m.kind === "STAFF")?.title).toBe("Staff meeting: the polls");
  });

  it("no call line twice in a game; interviews and visits keep their windows; a staff topic its own", () => {
    for (const { code, worlds } of games) {
      const lines = new Set<string>();
      let press = -99;
      let visit = -99;
      let prev: Record<string, number> = {};
      for (const w of worlds) {
        const where = `${code} m${w.turn}`;
        for (const m of w.agenda.filter(isLeaderCall)) {
          expect(lines.has(m.situation), `${where} ${m.situation}`).toBe(false);
          lines.add(m.situation);
        }
        if (w.agenda.some((m) => m.kind === "PRESS")) {
          expect(w.turn - press, `${where} interview`).toBeGreaterThanOrEqual(PRESS_WINDOW);
          press = w.turn;
        }
        if (w.agenda.some((m) => m.kind === "VISIT")) {
          expect(w.turn - visit, `${where} visit`).toBeGreaterThanOrEqual(VISIT_WINDOW);
          visit = w.turn;
        }
        // A topic held again inside its window only when its measure got 10 points worse
        const used = w.director.lastUsed;
        for (const [k, v] of Object.entries(used)) {
          const topic = /^meet:staff:(\w+)$/.exec(k)?.[1];
          if (!topic || v !== w.turn || prev[k] === undefined || w.turn - prev[k] >= STAFF_WINDOW) continue;
          const worse = (used[`${k}:worse`] ?? 0) - (prev[`${k}:worse`] ?? Number.POSITIVE_INFINITY);
          expect(worse, `${where} staff ${topic} again after m${prev[k]}`).toBeGreaterThanOrEqual(10);
        }
        prev = { ...used };
      }
    }
  });
});
