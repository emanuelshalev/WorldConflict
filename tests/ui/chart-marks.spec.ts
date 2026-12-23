import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { type Box, placeLabels } from "../../ui/src/components/chart/chips";
import { cameraFor } from "../../ui/src/components/chart/frame";
import { type AnswerLike, chipsFor, marksFor, placeIndex, placesOf, tensionAnchor } from "../../ui/src/components/chart/marks";
import { type OverlayInput, inBox, layoutOverlay } from "../../ui/src/components/chart/overlay";
import type { Rect } from "../../ui/src/components/chart/projection";
import type { ChartChip, ChartMark, LonLat } from "../../ui/src/components/chart/types";

/**
 * The chart's marks and labels (design review 8.3 B2-a and B2-b), on the agreed prototype's month
 * (tests/fixtures/atlas-month.json): an answer's marks are exactly its actions and relations keys;
 * no mark starts, ends or runs inside the Home inset, and no badge sits in it; one placement pass
 * puts every label and chip without two boxes meeting and none outside the free area, at the
 * phone, the short screen and the tablet, before and after Execute, the rest counted in "+n".
 */
const FX = JSON.parse(readFileSync(join(__dirname, "..", "fixtures", "atlas-month.json"), "utf8"));
const NAMES: Record<string, string> = { USA: "US", IRN: "Iran", ARE: "UAE", ISR: "Israel", GBR: "UK", OMN: "Oman" };
const ctx = { home: FX.home, flashpoint: FX.flashpoint, name: (id: string) => NAMES[id] ?? id, tensionAt: tensionAnchor(FX.flashpoint, FX.affected, FX.home) };
const subject = { home: FX.home, countries: FX.affected, war: FX.war, flashpoint: FX.flashpoint };
const fp = placesOf(FX.flashpoint);
const places = placeIndex(fp);
const capitals = FX.capitals as Record<string, LonLat>;
const STEPS: Array<[number, AnswerLike[]]> = [
  [1, FX.crisis],
  [2, FX.move],
  [3, FX.call],
];

/** The free area of the chart at each size, as the layout leaves it (layout.md, the prototype). */
const SIZES: Record<string, { free: Rect; small: boolean }> = {
  "390x844": { free: { x: 0, y: 0, w: 390, h: 186 }, small: true },
  "720x450": { free: { x: 0, y: 0, w: 240, h: 411 }, small: true },
  "1024x768": { free: { x: 429, y: 58, w: 302, h: 637 }, small: false },
  "1440x900": { free: { x: 477, y: 58, w: 653, h: 768 }, small: false },
  "1920x1080": { free: { x: 630, y: 58, w: 914, h: 948 }, small: false },
};

function decision(pickStep: number): { marks: ChartMark[]; chips: ChartChip[] } {
  // Each card on its default (pen) but the one on screen, whose first answer is picked (mine)
  const marks: ChartMark[] = [];
  const chips: ChartChip[] = [];
  for (const [step, answers] of STEPS) {
    const a = answers[0];
    const style = step === pickStep ? "mine" : "pen";
    marks.push(...marksFor(a, step, style, ctx));
    chips.push(...chipsFor(a, step, style, ctx));
  }
  return { marks, chips };
}

function resultChips(r: (typeof FX.results)[number]): ChartChip[] {
  const out: ChartChip[] = [];
  for (const v of r.yourView) {
    const [b, a] = [Math.round(v.before), Math.round(v.after)];
    if (a !== b) out.push({ id: `v:${v.id}`, at: { country: v.id }, text: `${NAMES[v.id] ?? v.id}'s view ${b} → ${a}`, tone: a > b ? "up" : "dn", style: "done" });
  }
  out.push({ id: "tension", at: ctx.tensionAt, text: `World tension ${r.tension.before} → ${r.tension.after}`, tone: r.tension.after < r.tension.before ? "up" : "dn", style: "done" });
  for (const w of r.wars) out.push({ id: `front:${w.vs}`, at: { country: w.vs }, text: `The front ${w.frontBefore} → ${w.frontAfter}`, tone: w.frontAfter > w.frontBefore ? "up" : "dn", style: "done" });
  out.push({ id: "approval", at: { home: true }, text: `Approval ${Math.round(r.approval.before)}% → ${Math.round(r.approval.after)}%`, tone: "up", style: "done" });
  return out;
}

function overlayAt(size: string, marks: ChartMark[], chips: ChartChip[], inset: Box | null = null) {
  const { free, small } = SIZES[size];
  const { view } = cameraFor(subject, capitals, free, small, fp?.frame);
  const inp: OverlayInput = {
    subject,
    phase: "plan",
    marks,
    chips,
    view,
    free,
    capitals,
    places,
    placeLabels: (fp?.places ?? []).filter((p) => p.role !== "event").map((p) => ({ name: p.name, at: [p.lon, p.lat] as LonLat, sea: p.role === "sea" })),
    names: [
      { id: "IRN", text: "IRAN", at: [54.9, 32.6], war: true },
      { id: "SAU", text: "SAUDI ARABIA", at: [44.6, 23.8] },
      { id: "ARE", text: "UAE", at: [54.1, 23.6] },
      { id: "OMN", text: "OMAN", at: [57.3, 21.0] },
      { id: "IRQ", text: "IRAQ", at: [43.3, 33.1] },
    ],
    inset,
    obstacles: [],
    small,
    rem: 16,
    ticks: !small,
    pin: { at: [56.34, 25.12], text: "Tanker hit" },
  };
  return layoutOverlay(inp);
}

const meet = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const insideOf = (a: Box, r: Rect) => a.x >= r.x - 0.01 && a.y >= r.y - 0.01 && a.x + a.w <= r.x + r.w + 0.01 && a.y + a.h <= r.y + r.h + 0.01;

describe("an answer's marks come only from its data", () => {
  for (const [step, answers] of STEPS) {
    for (const a of answers) {
      it(`step ${step}, ${a.label}: one mark per action and per relations key`, () => {
        const m = marksFor(a, step, "pen", ctx);
        const want = [
          ...(a.actions ?? []).map((x) => `action:${x.type}`),
          ...Object.keys(a.effects ?? {})
            .filter((k) => k.startsWith("relations:") && k.slice(10) !== FX.home && a.effects?.[k])
            .map((k) => `relations:${k.slice(10)}`),
        ];
        const got = m.map((x) => (x.source.kind === "action" ? `action:${x.source.type}` : `relations:${x.source.country}`));
        expect(got.sort()).toEqual(want.sort());
        expect(m.every((x) => x.step === step)).toBe(true);
      });
    }
  }

  it("the strike lands on its place and starts where the player's forces stand", () => {
    const [m] = marksFor(FX.crisis.find((o: AnswerLike) => o.id === "strike"), 1, "mine", ctx);
    expect(m.to).toEqual({ place: "Bandar Abbas" });
    expect(m.from).toEqual({ place: "US forces" });
    expect(m.shape).toBe("arc");
    expect(m.tone).toBe("red");
  });

  it("forecast chips say about, and a change under one half says a little", () => {
    const c = chipsFor(FX.call.find((o: AnswerLike) => o.id === "talks"), 3, "pen", ctx);
    expect(c.find((x) => x.id.endsWith("relations:IRN"))?.text).toBe("Iran's view about +4");
    expect(c.find((x) => x.id.endsWith("approval"))?.text).toBe("Approval a little down");
    const s = chipsFor(FX.crisis.find((o: AnswerLike) => o.id === "strike"), 1, "pen", ctx);
    expect(s.find((x) => x.id.endsWith("tension"))?.text).toBe("World tension about +8");
    expect(s.every((x) => !/\d\.\d/.test(x.text) || x.text.startsWith("Growth"))).toBe(true);
  });
});

describe("no mark runs through the Home inset", () => {
  for (const size of ["1024x768", "1440x900", "1920x1080"]) {
    it(`at ${size}, for every answer`, () => {
      const { free } = SIZES[size];
      const inset: Box = { x: free.x + 12, y: free.y + 12, w: 240, h: 90 };
      for (const [step, answers] of STEPS) {
        for (const a of answers) {
          const ov = overlayAt(size, marksFor(a, step, "mine", ctx), chipsFor(a, step, "mine", ctx), inset);
          for (const m of ov.marks) {
            expect(inBox(m.from, inset), `${a.label} starts in the inset`).toBe(false);
            expect(inBox(m.to, inset), `${a.label} ends in the inset`).toBe(false);
            expect(inBox(m.badge, inset, 9), `${a.label}'s badge in the inset`).toBe(false);
            if (m.d) {
              const n = m.d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
              const [ax, ay, cx, cy, bx, by] = n;
              for (let i = 0; i <= 40; i++) {
                const t = i / 40;
                const p: [number, number] = [(1 - t) ** 2 * ax + 2 * (1 - t) * t * cx + t * t * bx, (1 - t) ** 2 * ay + 2 * (1 - t) * t * cy + t * t * by];
                expect(inBox(p, inset), `${a.label} crosses the inset`).toBe(false);
              }
            }
          }
          for (const p of ov.labels.placed) expect(meet(p, inset), `${p.text} on the inset`).toBe(false);
        }
      }
    });
  }

  it("a country off the chart is reached at the edge", () => {
    const oman = FX.crisis.find((o: AnswerLike) => o.id === "oman");
    const ov = overlayAt("1440x900", marksFor(oman, 1, "mine", ctx), []);
    const isr = ov.marks.find((m) => m.id.endsWith("relations:ISR"));
    expect(isr?.edge).toBe(true);
    const { free } = SIZES["1440x900"];
    const onEdge = Math.abs((isr?.to[0] ?? 0) - free.x) < 8 || Math.abs((isr?.to[1] ?? 0) - free.y) < 8 || Math.abs((isr?.to[0] ?? 0) - (free.x + free.w)) < 8 || Math.abs((isr?.to[1] ?? 0) - (free.y + free.h)) < 8;
    expect(onEdge).toBe(true);
  });
});

describe("one placement pass: no two labels meet, none leaves the free area", () => {
  const cases: Array<[string, () => { marks: ChartMark[]; chips: ChartChip[] }]> = [
    ["the crisis, first answer picked", () => decision(1)],
    ["the call, first answer picked", () => decision(3)],
    ["the result, strike", () => ({ marks: [], chips: resultChips(FX.results[0]) })],
    ["the result, reply through Oman", () => ({ marks: [], chips: resultChips(FX.results[1]) })],
  ];
  for (const size of ["390x844", "720x450", "1024x768"]) {
    for (const [name, make] of cases) {
      it(`${size}: ${name}`, () => {
        const { marks, chips } = make();
        const ov = overlayAt(size, marks, chips);
        const { free } = SIZES[size];
        const boxes: Box[] = [...ov.labels.placed, ...(ov.labels.more ? [ov.labels.more] : [])];
        for (const b of boxes) expect(insideOf(b, free), `${(b as { text?: string }).text} outside the free area`).toBe(true);
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) expect(meet(boxes[i], boxes[j]), `${(boxes[i] as { text?: string }).text} meets ${(boxes[j] as { text?: string }).text}`).toBe(false);
        // every chip is either on the chart or counted
        const shown = ov.labels.placed.filter((p) => p.kind === "chip").length;
        expect(shown + ov.labels.folded.length).toBe(chips.length);
        if (ov.labels.folded.length) expect(ov.labels.more?.text).toBe(`+${ov.labels.folded.length} more`);
      });
    }
  }

  it("folds what does not fit into a counted chip, and is deterministic", () => {
    const free = { x: 0, y: 0, w: 220, h: 90 };
    const items = Array.from({ length: 12 }, (_, i) => ({ id: `c${i}`, kind: "chip" as const, text: `Chip number ${i}`, at: [110, 30] as [number, number], w: 120, h: 20 }));
    const a = placeLabels(items, free, []);
    const b = placeLabels(items, free, []);
    expect(a).toEqual(b);
    expect(a.folded.length).toBeGreaterThan(0);
    expect(a.placed.length + a.folded.length).toBe(12);
    expect(a.more?.text).toBe(`+${a.folded.length} more`);
  });
});
