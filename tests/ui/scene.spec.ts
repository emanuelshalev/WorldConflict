import { describe, expect, it, vi } from "vitest";

// The UI store reads window.location at import; a bare stand-in is enough for these pure helpers
vi.hoisted(() => {
  (globalThis as unknown as { window: unknown }).window ??= { location: { search: "" }, innerWidth: 1440 };
});
import { howMuchBox } from "../../ui/src/components/game/howMuch";
import { type AgendaItem, monthSteps, stackLine, stackSentences } from "../../ui/src/lib/agenda";
import { monthSubject, sceneLayers, stepAnswer } from "../../ui/src/components/chart/scene";
import type { ConditionStatus, DecisionOption, GameState, Impact, PendingDecision } from "../../ui/src/store/gameStore";

/**
 * The decision scene (B2): "How much?" over the chart's free area and never over the slip (design
 * review 8.3 B2-c), the month's steps (the crisis, the mission move, one more card from month 2),
 * the folded stack's line and its sentence when a minister's free answer hurts a goal (B2-d), and
 * the chart drawing each step's answer: dashed when left, solid when picked, a preview on hover.
 */

const opt = (id: string, p: Partial<DecisionOption> = {}): DecisionOption => ({ id, label: id, description: "", effects: {}, actions: [], backedBy: [], ...p }) as DecisionOption;
const crisis = (id: string, title: string, options: DecisionOption[], affected = ["IRN", "USA"]): PendingDecision =>
  ({ id, title, situation: "", urgency: "URGENT", options, defaultOptionId: options[0].id, affectedCountries: affected, deadlineTurn: 9, templateId: id }) as unknown as PendingDecision;
const item = (p: Partial<AgendaItem> & Pick<AgendaItem, "key" | "kind" | "title">): AgendaItem => ({ needsYou: true, state: "todo", stateText: "To do", ...p });
const impact = (p: Partial<Impact>): Impact => ({ helps: [], hurts: [], breaks: [], bonusHelps: [], bonusHurts: [], score: 0, links: [], ...p }) as Impact;

describe('"How much?" opens over the free chart area, never over the slip', () => {
  it("at 1024x768: at most the free area's width, ending left of the slip", () => {
    const free = { x: 429, y: 58, w: 303, h: 637 };
    const slip = { x: 739, y: 58, w: 277, h: 637 };
    const sheet = { x: 8, y: 58, w: 416, h: 637 };
    const card = { x: 24, y: 300, w: 384, h: 92 };
    const b = howMuchBox(card, free, [slip, sheet], { w: 1024, h: 768 });
    expect(b.mode).toBe("over");
    expect(b.w).toBeLessThanOrEqual(free.w);
    expect(b.x).toBeGreaterThanOrEqual(free.x);
    expect(b.x + b.w).toBeLessThanOrEqual(slip.x);
    expect(b.x).toBeGreaterThanOrEqual(sheet.x + sheet.w);
    expect(b.y + Math.min(b.maxH, 220)).toBeLessThanOrEqual(free.y + free.h);
  });
  it("cuts a panel that reaches into the free area", () => {
    const b = howMuchBox({ x: 0, y: 100, w: 300, h: 80 }, { x: 400, y: 0, w: 800, h: 700 }, [{ x: 900, y: 0, w: 300, h: 700 }], { w: 1200, h: 700 });
    expect(b.x + b.w).toBeLessThanOrEqual(900);
  });
  it("opens inside its card where the free area is too small (the phone, the short screen)", () => {
    expect(howMuchBox({ x: 8, y: 400, w: 374, h: 90 }, { x: 0, y: 0, w: 390, h: 186 }, [], { w: 390, h: 844 }).mode).toBe("inline");
    expect(howMuchBox({ x: 8, y: 100, w: 440, h: 90 }, { x: 472, y: 0, w: 240, h: 411 }, [], { w: 720, h: 450 }).mode).toBe("over");
  });
});

const tanker = crisis("tanker", "Tanker seized", [opt("escort", { effects: { pc: -1, approval: 2 } }), opt("strike", { actions: [{ type: "MILITARY_STRIKE", targetCountryId: "IRN" }], effects: { "relations:IRN": -10 }, tensionDelta: 8 } as Partial<DecisionOption>)]);
const sudan = crisis("sudan", "Incident with Sudan", [opt("protest"), opt("ignore")], ["SDN", "USA"]);
const items: AgendaItem[] = [
  item({ key: "crisis:tanker", kind: "crisis", title: tanker.title, decision: tanker }),
  item({ key: "move", kind: "move", title: "The move for your mission", call: true, yourCall: { id: "move", kind: "move", title: "The move for your mission", cards: [{ id: "order:0", label: "Court the UAE", action: { type: "DIPLOMACY_IMPROVE_RELATIONS", targetCountryId: "ARE" }, pc: 1, helps: [], hurts: [], breaks: [], bonusHelps: [], advisers: [] }], skip: { label: "Hold this month" } } as never }),
  item({ key: "crisis:sudan", kind: "crisis", title: sudan.title, decision: sudan }),
  item({ key: "meetings", kind: "meetings", title: "Small meetings (2)" }),
  item({ key: "own", kind: "own", title: "Your own orders", needsYou: false, state: "optional" }),
];
const status: ConditionStatus[] = [{ label: "Voters stay on side (approval 56%+)", short: "Voters stay on side", met: false, failed: false, bonus: false, now: 54, need: 56, unit: "%" } as ConditionStatus];
const stateAt = (turn: number, p: Partial<GameState> = {}): GameState =>
  ({
    worldState: { turn, playerCountryId: "USA", flashpointId: "hormuz-convoy", countries: [{ id: "USA", atWarWith: ["IRN"] }], objective: null },
    decisionChoices: {},
    reviewed: {},
    pendingActions: [],
    missionImpact: {},
    objectiveStatus: status,
    advice: null,
    ...p,
  }) as unknown as GameState;

describe("the month's steps and the folded stack", () => {
  it("month 1 is the crisis and Your first move; the rest is the stack", () => {
    const { steps, rest } = monthSteps(items, stateAt(0));
    expect(steps.map((s) => [s.n, s.name])).toEqual([
      [1, "Tanker seized"],
      [2, "Your first move"],
    ]);
    expect(rest.map((x) => x.key)).toEqual(["crisis:sudan", "meetings"]);
    expect(stackLine(rest)).toBe("Your ministers take 2 more · Free");
  });
  it("from month 2 one more card that is new, never more than three", () => {
    const { steps, rest } = monthSteps(items, stateAt(3));
    expect(steps.map((s) => s.name)).toEqual(["Tanker seized", "Your move", "Incident with Sudan"]);
    expect(steps.every((s) => s.name.split(" ").length <= 3)).toBe(true);
    expect(rest.map((x) => x.key)).toEqual(["meetings"]);
  });
  it("says so when a minister's free answer hurts a goal, naming the thing and the goal", () => {
    const rest = [items[2]];
    const hurt = stateAt(3, { decisionChoices: { sudan: "protest" }, missionImpact: { sudan: { protest: impact({ hurts: [status[0].label] }) } } as never });
    expect(stackSentences(rest, hurt)).toEqual(["On Incident with Sudan, your ministers' answer hurts voters stay on side."]);
    expect(stackSentences(rest, stateAt(3))).toEqual([]);
  });
});

describe("the chart draws each step's answer", () => {
  const steps = monthSteps(items, stateAt(3)).steps;
  it("dashed when left, solid when picked, a preview under the pointer", () => {
    expect(stepAnswer(items[0], stateAt(3), null)).toMatchObject({ style: "pen" });
    const picked = stateAt(3, { decisionChoices: { tanker: "strike" }, reviewed: { tanker: true } });
    expect(stepAnswer(items[0], picked, null)).toMatchObject({ style: "mine", answer: { id: "strike" } });
    expect(stepAnswer(items[0], stateAt(3), { key: "crisis:tanker", id: "strike" })).toMatchObject({ style: "pre", answer: { id: "strike" } });
  });
  it("a crisis left alone draws what Execute sends: its default, an unreviewed choice, nothing when let pass (D-130)", () => {
    expect(stepAnswer(items[0], stateAt(3), null)).toMatchObject({ style: "pen", answer: { id: "escort" } });
    expect(stepAnswer(items[0], stateAt(3, { decisionChoices: { tanker: "strike" } }), null)).toMatchObject({ style: "pen", answer: { id: "strike" } });
    expect(stepAnswer(items[0], stateAt(3, { skipped: { "pass:tanker": true } } as Partial<GameState>), null).answer).toBeNull();
    // From its deadline month the engine runs the default, so a pass no longer holds
    expect(stepAnswer(items[0], stateAt(9, { skipped: { "pass:tanker": true } } as Partial<GameState>), null)).toMatchObject({ answer: { id: "escort" } });
  });
  it("left alone, the mission move sends no order, so it draws nothing", () => {
    expect(stepAnswer(items[1], stateAt(3), null).answer).toBeNull();
    expect(stepAnswer(items[1], stateAt(3), { key: "move", id: "order:0" })).toMatchObject({ style: "pre" });
  });
  it("the subject holds the steps' countries and the home; the picked strike draws one numbered arc", () => {
    const st = stateAt(3, { decisionChoices: { tanker: "strike" }, reviewed: { tanker: true } });
    const subj = monthSubject(steps, st);
    expect(subj?.countries).toEqual(expect.arrayContaining(["IRN", "USA", "SDN", "ARE"]));
    const { marks, chips } = sceneLayers(steps, items[0], st, null, false);
    const strike = marks.filter((m) => m.source.kind === "action");
    expect(strike).toHaveLength(1);
    expect(strike[0]).toMatchObject({ step: 1, style: "mine", shape: "arc" });
    expect(chips.some((c) => c.text === "World tension about +8")).toBe(true);
  });
});
