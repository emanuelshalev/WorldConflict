// Layout audit (devloop/kit/layout-audit.mjs, devloop/method/layout-audit.md): the measurement runs
// in a real browser on static fixtures (a scroll box holding controls, a fixed centre column, a
// collapsed summary, a covered control, a clipped control, a long page) and the rules turn the
// measurements into violations per viewport.
import { chromium, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
// @ts-expect-error: plain ESM module without type declarations
import * as la from "../../devloop/kit/layout-audit.mjs";

type Any = Record<string, any>;

let browser: Browser;
let page: Page;
beforeAll(async () => {
  browser = await chromium.launch();
  page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
}, 60_000);
afterAll(async () => {
  await browser?.close();
});

const BASE = "<style>*{box-sizing:border-box}body{margin:0;font:16px sans-serif}button{display:block;height:40px;margin:5px}</style>";

async function measure(html: string, cfg: Any, viewport = { width: 1366, height: 768 }) {
  await page.setViewportSize(viewport);
  await page.setContent(`<!doctype html><html><head>${BASE}</head><body>${html}</body></html>`);
  return page.evaluate(la.measureLayout, cfg) as Promise<Any>;
}

const buttons = (n: number, cls = "b") => Array.from({ length: n }, (_, i) => `<button class="${cls}">Item ${i + 1}</button>`).join("");

describe("layout audit: measurements in the browser", () => {
  it("finds a scroll box that hides controls, and the controls below its fold", async () => {
    const html = `<div style="display:flex;height:100vh"><main style="flex:1">${buttons(2, "m")}</main>
      <aside class="rail" style="width:300px;height:300px;overflow:auto">${buttons(12)}</aside></div>`;
    const m = await measure(html, { regions: [{ id: "rail", selector: ".rail .b" }], content: ["main", ".rail"] });
    expect(m.scrollers).toHaveLength(1);
    const s = m.scrollers[0];
    expect(s.label).toMatch(/^aside\.rail/);
    expect(s.interactive).toBe(12);
    expect(s.hiddenInteractive).toBeGreaterThanOrEqual(5);
    expect(s.hiddenPx).toBeGreaterThan(200);
    expect(s.regions).toEqual(["rail"]);
    expect(m.hidden.filter((h: Any) => h.where === "container").length).toBe(s.hiddenInteractive);
    expect(m.page.scrolls).toBe(false);
    const v = la.evaluateRules(m, la.DEFAULT_RULES);
    expect(v.map((x: Any) => x.rule)).toEqual(expect.arrayContaining(["no-inner-scroll", "no-hidden-items"]));
    // An exempt scroller is reported but never ruled
    const ex = await measure(html, { exempt: [".rail"], content: ["main", ".rail"] });
    expect(ex.scrollers[0].exempt).toBe(true);
    expect(la.evaluateRules(ex, [{ id: "x", check: "inner-scroll" }])).toEqual([]);
  });

  it("measures a fixed centre column's used width and empty sides", async () => {
    const html = `<div class="col" style="width:800px;margin:0 auto;height:200px"></div>`;
    const m = await measure(html, { content: [".col"] }, { width: 1920, height: 1080 });
    expect(m.width.ratio).toBeCloseTo(800 / 1920, 2);
    expect(m.width.left).toBe(560);
    expect(m.width.right).toBe(560);
    const v = la.evaluateRules(m, la.DEFAULT_RULES);
    expect(v.map((x: Any) => x.rule)).toEqual(["use-the-width"]);
    expect(v[0].message).toMatch(/used width 0\.42 < 0\.85/);
    // A layout that grows with the screen passes; a gap between two columns does not count as used
    const fluid = await measure(`<div style="display:flex;gap:40px;padding:0 16px"><section class="c" style="flex:2;height:50px"></section><section class="c" style="flex:1;height:50px"></section></div>`, { content: [".c"] }, { width: 1920, height: 1080 });
    expect(fluid.width.ratio).toBeGreaterThan(0.95);
    expect(fluid.width.largestGap).toBe(40);
    expect(la.evaluateRules(fluid, la.DEFAULT_RULES)).toEqual([]);
  });

  it("tells expanded, collapsed (a visible counted summary) and missing regions apart", async () => {
    const regions = [{ id: "items", selector: ".items li", summary: ".summary" }];
    const collapsed = await measure(`<button class="summary" aria-expanded="false">Items (5)</button><ul class="items" style="display:none"><li>a</li></ul>`, { regions }, { width: 390, height: 844 });
    expect(collapsed.regions[0]).toMatchObject({ id: "items", state: "collapsed", present: false, summary: { counted: true } });
    expect(la.evaluateRules(collapsed, la.DEFAULT_RULES)).toEqual([]);

    const uncounted = await measure(`<button class="summary">Items</button><ul class="items" style="display:none"><li>a</li></ul>`, { regions }, { width: 390, height: 844 });
    expect(uncounted.regions[0].state).toBe("missing");
    expect(la.evaluateRules(uncounted, la.DEFAULT_RULES).map((x: Any) => x.rule)).toEqual(["collapsed-not-hidden"]);

    const below = await measure(`<div style="height:2000px"></div><ul class="items"><li>a</li></ul>`, { regions }, { width: 1024, height: 768 });
    expect(below.regions[0].state).toBe("below");
    expect(below.page.scrolls).toBe(true);
    expect(below.hidden).toEqual([expect.objectContaining({ where: "page", region: true, regions: ["items"] })]);

    const expanded = await measure(`<ul class="items"><li>a</li></ul>`, { regions }, { width: 1024, height: 768 });
    expect(expanded.regions[0].state).toBe("expanded");
  });

  it("finds a covered control (elementFromPoint) and a clipped one", async () => {
    const html = `<div style="position:relative"><button class="under">Under</button>
      <div class="cover" style="position:absolute;inset:0;height:60px;background:#000"></div></div>
      <div class="clip" style="height:60px;overflow:hidden;position:relative">${buttons(1, "ok")}<button class="lost" style="position:absolute;top:200px">Lost</button></div>`;
    const m = await measure(html, {});
    expect(m.occluded).toEqual([expect.objectContaining({ label: 'button.under "Under"', by: "div.cover" })]);
    expect(m.cutoff).toEqual([expect.objectContaining({ label: 'button.lost "Lost"', where: "clipped", by: expect.stringMatching(/^div\.clip/) })]);
    expect(la.evaluateRules(m, [{ id: "c", check: "occluded" }, { id: "k", check: "cutoff" }]).map((x: Any) => x.rule)).toEqual(["c", "k"]);
  });

  it("measures only inside a root (a dialog over the page) and ignores listed subtrees", async () => {
    const html = `<div class="behind" style="height:200px;overflow:auto">${buttons(10)}</div>
      <div class="dialog" style="position:fixed;inset:100px">${buttons(2, "d")}</div><div class="ticker">${buttons(1, "t")}</div>`;
    const m = await measure(html, { root: ".dialog" });
    expect(m.scrollers).toEqual([]);
    expect(m.interactive.total).toBe(2);
    const ig = await measure(html, { ignore: [".behind", ".ticker"] });
    expect(ig.scrollers).toEqual([]);
    expect(ig.interactive.total).toBe(2);
  });

  it("pinned-height: measures the fixed and sticky bars at the top and bottom edges, not layers or columns", async () => {
    const short = { width: 720, height: 450 };
    const html = `<header class="top" style="position:sticky;top:0;height:40px;background:#000"></header>
      <main style="height:1200px"><div class="toast" style="position:fixed;bottom:0;right:0;width:200px;height:50px"></div>
      <div class="layer" style="position:fixed;inset:0;pointer-events:none"></div>
      <nav class="side" style="position:fixed;top:0;bottom:0;left:0;width:400px"></nav>
      <div class="sheet" role="dialog" aria-modal="true" style="position:fixed;top:40px;bottom:0;left:0;right:0;pointer-events:none"></div></main>
      <footer class="bottom" style="position:fixed;bottom:0;left:0;right:0;height:64px;background:#000"></footer>`;
    const m = await measure(html, {}, short);
    expect(m.pinned.bars.map((b: Any) => [b.label, b.edge])).toEqual([
      ["header.top", "top"],
      ["footer.bottom", "bottom"],
    ]);
    expect(m.pinned.px).toBe(104);
    expect(m.pinned.ratio).toBeCloseTo(104 / 450, 3);
    const rule = { id: "one-line", check: "pinned-height", max: 0.12, when: { maxHeight: 560 } };
    const v = la.evaluateRules(m, [rule]);
    expect(v.map((x: Any) => x.rule)).toEqual(["one-line"]);
    expect(v[0].message).toMatch(/104px, 0\.23 of the height > 0\.12: header\.top \(top, 40px\); footer\.bottom \(bottom, 64px\)/);
    // One pinned line passes; overlapping bars count once; a taller screen is not ruled
    const one = await measure(`<header style="position:sticky;top:0;height:40px"><div style="position:sticky;top:0;height:30px"></div></header><main style="height:900px"></main>`, {}, short);
    expect(one.pinned.px).toBe(40);
    expect(la.evaluateRules(one, [rule])).toEqual([]);
    expect(la.evaluateRules({ ...m, viewport: { width: 1440, height: 900 } }, [rule])).toEqual([]);
    expect(la.summarize(m).pinned).toBe(0.23);
    // A non-modal sheet with the dialog role is a bar over the page, not a layer: it counts
    const sheet = await measure(`<main style="height:1200px"></main><div class="list" role="dialog" style="position:fixed;left:0;right:0;bottom:0;height:120px"></div>`, {}, short);
    expect(sheet.pinned.bars.map((b: Any) => [b.label, b.edge])).toEqual([["div.list", "bottom"]]);
    expect(sheet.pinned.px).toBe(120);
  });

  it("first-focus: the focus is inside a listed region when the state arrives", async () => {
    const regions = [{ id: "answers", selector: "[data-region=answers]" }];
    const html = (focusFirst: boolean) => `<button class="menu">Menu</button><div data-region="answers" role="group"><button class="a1">One</button><button>Two</button></div>
      <script>${focusFirst ? "document.querySelector('.a1').focus()" : "document.querySelector('.menu').focus()"}</script>`;
    const rule = { id: "focus-on-answers", check: "first-focus", regions: ["answers"] };
    const good = await measure(html(true), { regions });
    expect(good.focus).toEqual({ label: 'button.a1 "One"', regions: ["answers"] });
    expect(la.evaluateRules(good, [rule])).toEqual([]);
    const bad = await measure(html(false), { regions });
    expect(la.evaluateRules(bad, [rule])[0].message).toBe('the focus is on button.menu "Menu", outside answers');
    const none = await measure(`<div data-region="answers"><button>One</button></div>`, { regions });
    expect(none.focus).toBeNull();
    expect(la.evaluateRules(none, [rule])[0].message).toMatch(/^nothing holds the focus; it belongs in answers/);
    expect(la.evaluateRules(good, [{ id: "any", check: "first-focus" }])).toEqual([]);
  });

  it("focus-path: walks Tab from the first focus; a stop out of view, under a bar or without a ring fails", async () => {
    const ring = "button:focus-visible{outline:3px solid #ffb000;outline-offset:2px}";
    const page2 = async (body: string, style = ring) => {
      await page.setViewportSize({ width: 720, height: 450 });
      await page.setContent(`<!doctype html><html><head>${BASE}<style>${style}</style></head><body>${body}</body></html>`);
      await page.focus(".first");
    };
    // Good: a sticky top line, the page's scroll padding clears it, every control has a ring
    await page2(`<header style="position:sticky;top:0;height:40px;background:#000;z-index:2"></header>
      <style>html{scroll-padding-top:48px}</style>${buttons(12).replace('class="b"', 'class="b first"')}`);
    let stops = await la.walkFocus(page, { steps: 8, settleMs: 0 });
    expect(stops).toHaveLength(9);
    expect(stops.every((s: Any) => s.inView && !s.coveredBy)).toBe(true);
    expect(stops.slice(1).every((s: Any) => s.ring)).toBe(true);
    // The focus and the scroll are put back
    expect(await page.evaluate(() => [document.activeElement?.textContent, window.scrollY])).toEqual(["Item 1", 0]);
    const vp = { width: 720, height: 450 };
    const base = { viewport: vp, page: { scrolls: true, overflowPx: 0 }, scrollers: [], hidden: [], cutoff: [], occluded: [], width: { ratio: 1, left: 0, right: 0, largestGap: 0 }, regions: [] };
    const rule = { id: "focus-never-covered", check: "focus-path", steps: 8 };
    expect(la.evaluateRules({ ...base, focusPath: stops }, [rule])).toEqual([]);

    // Bad: a fixed bottom bar with no scroll padding covers the stops the browser scrolls to
    await page2(`${buttons(12).replace('class="b"', 'class="b first"')}<footer class="bar" style="position:fixed;bottom:0;left:0;right:0;height:120px;background:#000"></footer>`);
    stops = await la.walkFocus(page, { steps: 10, settleMs: 0 });
    let v = la.evaluateRules({ ...base, focusPath: stops }, [rule]);
    expect(v).toHaveLength(1);
    expect(v[0].message).toMatch(/^\d+ focus stop\(s\) fail: \d+ button\.b "Item \d+" \(under footer\.bar\)/);
    expect(stops.filter((s: Any) => s.coveredBy).every((s: Any) => s.coveredBy === "footer.bar")).toBe(true);
    // Bad: no ring on a Tab stop (the first focus came from a script, so its ring is not asked)
    await page2(buttons(3).replace('class="b"', 'class="b first"'), "button:focus{outline:none}");
    stops = await la.walkFocus(page, { steps: 2, settleMs: 0 });
    v = la.evaluateRules({ ...base, focusPath: stops }, [rule]);
    expect(v[0].message).toBe('2 focus stop(s) fail: 1 button.b "Item 2" (no ring); 2 button.b "Item 3" (no ring)');
    // A box shadow ring counts as a ring; a soft shadow does not
    await page2(buttons(3).replace('class="b"', 'class="b first"'), "button{box-shadow:0 2px 8px rgba(0,0,0,.4)}button:focus-visible{outline:none;box-shadow:0 0 0 3px #ffb000}");
    expect((await la.walkFocus(page, { steps: 2, settleMs: 0 })).slice(1).map((s: Any) => s.ring)).toEqual([true, true]);
    await page2(buttons(3).replace('class="b"', 'class="b first"'), "button{box-shadow:0 2px 8px rgba(0,0,0,.4)}button:focus-visible{outline:none}");
    expect((await la.walkFocus(page, { steps: 2, settleMs: 0 })).slice(1).map((s: Any) => s.ring)).toEqual([false, false]);
    // The walk ends when the focus leaves the last control; a measurement that was not walked fails
    await page2(buttons(2).replace('class="b"', 'class="b first"'));
    expect((await la.walkFocus(page, { steps: 6, settleMs: 0 })).map((s: Any) => s.step)).toEqual([0, 1]);
    expect(la.evaluateRules(base, [rule])[0].message).toMatch(/not walked/);
  });

  it("auditViewports walks the keyboard where a focus-path rule applies, after the measurement", async () => {
    await page.setContent(`<!doctype html><html><head>${BASE}<style>button:focus-visible{outline:3px solid #000}</style></head><body><div data-region="answers">${buttons(3)}</div><script>document.querySelector('.b').focus()</script></body></html>`);
    const rows = await la.auditViewports(page, {
      config: {
        regions: [{ id: "answers", selector: "[data-region=answers]" }],
        rules: [
          { id: "first", check: "first-focus", regions: ["answers"] },
          { id: "path", check: "focus-path", steps: 2, when: { maxHeight: 560 } },
        ],
      },
      viewports: [{ width: 720, height: 450 }, { width: 1440, height: 900 }],
      settleMs: 0,
    });
    expect(rows.map((r: Any) => r.violations)).toEqual([[], []]);
    expect(rows[0].measurement.focusPath.map((s: Any) => s.step)).toEqual([0, 1, 2]);
    expect(rows[1].measurement.focusPath).toBeUndefined();
    // The walk put the focus back, so the second viewport still reads the first focus
    expect(rows[1].measurement.focus.regions).toEqual(["answers"]);
  });

  it("auditViewports resizes, measures, screenshots and evaluates per viewport", async () => {
    await page.setContent(`<!doctype html><html><head>${BASE}</head><body><div class="col" style="max-width:900px;margin:0 auto;height:100px"></div></body></html>`);
    const rows = await la.auditViewports(page, {
      config: { content: [".col"], rules: [{ id: "w", check: "used-width", when: { minWidth: 1920 }, min: 0.85 }] },
      viewports: [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }],
      settleMs: 0,
    });
    expect(rows.map((r: Any) => r.viewport)).toEqual(["1366x768", "1920x1080"]);
    expect(rows[0].violations).toEqual([]);
    expect(rows[1].violations.map((v: Any) => v.rule)).toEqual(["w"]);
    const lines: string[] = [];
    expect(la.printAudit(rows, (l: string) => lines.push(l))).toBe(1);
    expect(lines.join("\n")).toMatch(/1920x1080 .* w: used width/s);
  });
});

describe("layout audit: rules", () => {
  it("applies a rule by viewport (min/max sizes, exact widths)", () => {
    expect(la.applies(undefined, { width: 390, height: 844 })).toBe(true);
    expect(la.applies({ minWidth: 1366, minHeight: 768 }, { width: 1366, height: 768 })).toBe(true);
    expect(la.applies({ minWidth: 1366, minHeight: 768 }, { width: 1440, height: 700 })).toBe(false);
    expect(la.applies({ widths: [390, 1024] }, { width: 1024, height: 768 })).toBe(true);
    expect(la.applies({ widths: [390, 1024] }, { width: 1366, height: 768 })).toBe(false);
    expect(la.applies({ maxWidth: 1024 }, { width: 1366, height: 768 })).toBe(false);
  });

  it("parses viewports and rejects a bad one", () => {
    expect(la.parseViewports("390x844, 1920x1080")).toEqual([{ width: 390, height: 844 }, { width: 1920, height: 1080 }]);
    expect(() => la.parseViewports("1920")).toThrow(/bad viewport/);
  });

  it("limits a check to some regions and allows a count", () => {
    const m = {
      viewport: { width: 1440, height: 900 },
      page: { scrolls: false, overflowPx: 0 },
      scrollers: [],
      hidden: [{ label: "a", where: "container", regions: ["log"] }],
      cutoff: [],
      occluded: [],
      width: { ratio: 1, left: 0, right: 0, largestGap: 0 },
      regions: [{ id: "state", state: "below" }, { id: "log", state: "missing" }],
    };
    expect(la.evaluateRules(m, [{ id: "f", check: "below-fold", regions: ["state"] }])).toEqual([]);
    expect(la.evaluateRules(m, [{ id: "f", check: "below-fold", max: 1 }])).toEqual([]);
    expect(la.evaluateRules(m, [{ id: "s", check: "collapsed-not-hidden", regions: ["state"] }])[0].message).toMatch(/state \(below\)/);
    expect(() => la.evaluateRules(m, [{ id: "z", check: "nope" }])).toThrow(/unknown layout check/);
    expect(la.summarize(m)).toMatchObject({ viewport: "1440x900", belowFold: 1, usedWidth: 1, regions: "state:b log:m" });
  });
});
