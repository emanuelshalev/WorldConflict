import { createElement } from "../../ui/node_modules/react/index.js";
import { renderToStaticMarkup } from "../../ui/node_modules/react-dom/server.node.js";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { fit, frameBox, latY, lonX, project, shapeOf, viewBox } from "../../ui/src/components/chart/projection";

/**
 * The chart's contract (architecture 11.2, B2-1): Mercator onto a world 1000 units wide, a camera
 * that frames the subject whole inside the free area between the panels, the land as simplified
 * paths, and a Chart that renders its frame for both phases (B3 places it, B4 draws its end view).
 */
type ChartMod = typeof import("../../ui/src/components/chart/Chart");
let C: ChartMod;
let Fr: typeof import("../../ui/src/components/chart/frame");
beforeAll(async () => {
  vi.stubGlobal("window", { location: { search: "" }, innerWidth: 1440, matchMedia: () => ({ matches: false }), addEventListener: () => {}, removeEventListener: () => {} });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  C = await import("../../ui/src/components/chart/Chart");
  Fr = await import("../../ui/src/components/chart/frame");
});

describe("the chart's projection", () => {
  it("is Mercator on a world 1000 units wide", () => {
    expect(lonX(-180)).toBe(0);
    expect(lonX(180)).toBe(1000);
    expect(latY(0)).toBeCloseTo(500, 6);
    // north is up, and latitude stretches away from the equator
    expect(latY(40)).toBeLessThan(latY(20));
    expect(latY(30) - latY(40)).toBeGreaterThan(latY(0) - latY(10));
    expect(project([51.389, 35.6892])[0]).toBeCloseTo(642.75, 1);
  });

  it("fits a frame whole and centred in the free area", () => {
    const box = frameBox([44, 22, 62, 38]);
    const rect = { x: 400, y: 60, w: 700, h: 600 };
    const v = fit(box, rect, 26);
    const [x0, y0] = [v.tx + box[0] * v.k, v.ty + box[1] * v.k];
    const [x1, y1] = [x0 + box[2] * v.k, y0 + box[3] * v.k];
    expect(x0).toBeGreaterThanOrEqual(rect.x + 26 - 0.01);
    expect(y0).toBeGreaterThanOrEqual(rect.y + 26 - 0.01);
    expect(x1).toBeLessThanOrEqual(rect.x + rect.w - 26 + 0.01);
    expect(y1).toBeLessThanOrEqual(rect.y + rect.h - 26 + 0.01);
    expect((x0 + x1) / 2).toBeCloseTo(rect.x + rect.w / 2, 3);
    expect((y0 + y1) / 2).toBeCloseTo(rect.y + rect.h / 2, 3);
    // the view box inverts the camera
    const vb = viewBox(v, rect);
    expect(vb[0]).toBeLessThanOrEqual(box[0]);
    expect(vb[0] + vb[2]).toBeGreaterThanOrEqual(box[0] + box[2]);
  });

  it("draws a polygon as a closed path and drops vertices closer than the tolerance", () => {
    const ring = [[50, 30], [50.0001, 30.0001], [52, 30], [52, 28], [50, 28], [50, 30]];
    const s = shapeOf("X", { type: "Polygon", coordinates: [ring] });
    expect(s?.d.startsWith("M")).toBe(true);
    expect(s?.d.endsWith("Z")).toBe(true);
    expect(s?.d.match(/L/g)?.length).toBe(4);
  });
});

describe("the Chart frames the subject", () => {
  const subject = { home: "USA", countries: ["USA", "IRN", "ARE"], war: ["IRN"], pin: { at: { country: "ARE" }, label: "Tanker hit off Fujairah", kicker: "Tonight" } };
  const capitals = { USA: [-77.04, 38.9] as const, IRN: [51.39, 35.69] as const, ARE: [54.37, 24.45] as const };

  it("frames the subject's countries, not the player's own far away", () => {
    const b = Fr.subjectBox(subject, capitals);
    const west = (b[0] / 1000) * 360 - 180;
    expect(west).toBeGreaterThan(20);
    // the whole Gulf pair inside, a region wide
    const t = project(capitals.IRN);
    const a = project(capitals.ARE);
    for (const p of [t, a]) {
      expect(p[0]).toBeGreaterThan(b[0]);
      expect(p[0]).toBeLessThan(b[0] + b[2]);
      expect(p[1]).toBeGreaterThan(b[1]);
      expect(p[1]).toBeLessThan(b[1] + b[3]);
    }
    expect(b[2]).toBeGreaterThanOrEqual(60);
  });

  it("an explicit frame wins", () => {
    expect(Fr.subjectBox({ ...subject, frame: [40, 20, 66, 40] }, capitals)).toEqual(frameBox([40, 20, 66, 40]));
  });

  it("the free area is the box less the panels", () => {
    expect(Fr.freeRect(1920, 1080, { top: 58, left: 600, right: 380, bottom: 64 })).toEqual({ x: 600, y: 58, w: 940, h: 958 });
  });

  it.each(["plan", "result"] as const)("renders its frame in the %s phase", (phase) => {
    const html = renderToStaticMarkup(createElement(C.Chart, { subject, phase, label: "Chart of the Gulf", plate: { kicker: "March 2027", title: "Where your answers landed" } }));
    expect(html).toContain(`data-chart="${phase}"`);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Chart of the Gulf"');
    expect(html).toContain("chart-cam");
    expect(html).toContain("data-chart-free=");
    if (phase === "result") expect(html).toContain("Where your answers landed");
    else expect(html).not.toContain("Where your answers landed");
  });
});

describe("the legend says what the phase on screen draws", () => {
  it("before Execute the lines (left alone, your pick); after it your move and the chips' tones, never the plan's keys", async () => {
    const { legendKeys } = await import("../../ui/src/components/chart/frame");
    expect(legendKeys("plan", false).map((k) => k.text)).toEqual(["If you leave it", "Your pick"]);
    const after = legendKeys("result", true).map((k) => k.text);
    expect(after).toEqual(["Your move this month", "Better for you", "Worse for you", "At war with you"]);
    expect(after).not.toContain("If you leave it");
    expect(after).not.toContain("Your pick");
    // the Chart draws its legend from these keys, for its phase
    const src = (await import("node:fs")).readFileSync(new URL("../../ui/src/components/chart/Chart.tsx", import.meta.url), "utf8");
    expect(src).toContain("const keys = legendKeys(phase, subject.war.length > 0);");
    expect(src).not.toMatch(/>\s*If you leave it\s*</);
  });
});
