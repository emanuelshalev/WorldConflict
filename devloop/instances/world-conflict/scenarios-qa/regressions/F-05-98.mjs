// F-05-98 (iteration 5 build, B4's walk at 720x450): the state band wrapped to four rows and took
// about 185 of the 450 pixels. The layout's rule (layout.md 4.3, the audit's low-one-pinned-line):
// at 560 px tall or less and 701 wide or more, one pinned line, at most 12% of the height, on the
// desk and in Map mode; the band's capital figure and its "Political capital left" name stay on it.
// Seat: Hormuz Convoy as the United States, seed 4242 (_lib SEAT), month 1.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-98.mjs <outDir> <baseUrl> <apiUrl>
import path from 'node:path';
import { args, run, startGame } from './_lib.mjs';

const { out, base } = args('F-05-98');
const SIZES = [
  { width: 720, height: 450 },
  { width: 1024, height: 560 },
];

/** Runs in the page: the pinned bars (sticky or fixed, at least half the width, on one edge) and the band's rows. */
function measure() {
  const band = document.querySelector('[data-region="state"]');
  const pinned = [...document.querySelectorAll('body *')].filter((el) => {
    const s = getComputedStyle(el);
    if (s.position !== 'sticky' && s.position !== 'fixed') return false;
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    if (r.width < innerWidth / 2 || r.height < 1) return false;
    // On one edge only: a screen-high container (the fixed game frame) is not a bar
    return (r.top <= 1) !== (r.bottom >= innerHeight - 1);
  });
  // Count each pinned bar once: drop one inside another
  const outer = pinned.filter((el) => !pinned.some((o) => o !== el && o.contains(el)));
  const px = outer.reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
  const r = band?.getBoundingClientRect();
  // The band's rows: distinct tops of its visible direct controls and figures
  const tops = new Set(
    [...(band?.querySelectorAll('button, .sb-s, .sb-v') ?? [])]
      .map((el) => el.getBoundingClientRect())
      .filter((b) => b.width > 0 && b.height > 0)
      .map((b) => Math.round((b.top + b.bottom) / 2 / 12)),
  );
  return {
    px: Math.round(px),
    bars: outer.map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(el.getBoundingClientRect().height)}px`),
    bandH: r ? Math.round(r.height) : 0,
    rows: tops.size,
    text: (band?.textContent ?? '').replace(/\s+/g, ' '),
    capitalName: !!band?.querySelector('[data-point="capital"]')?.textContent?.includes('Political capital left'),
  };
}

await run('F-05-98', async (g, track) => {
  const s = track(await startGame({ variant: 'f0598', device: 'desktop', out: path.join(out, 'desktop'), base }));
  const p = s.page;
  for (const mode of ['desk', 'map']) {
    if (mode === 'map') {
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.locator('.mode-seg button').nth(1).click();
      await p.waitForTimeout(1200);
    }
    for (const v of SIZES) {
      await p.setViewportSize(v);
      await p.waitForTimeout(900);
      const m = await p.evaluate(measure);
      const at = `${mode} ${v.width}x${v.height}`;
      await s.look(`${mode}-${v.width}x${v.height}`);
      const limit = Math.round(v.height * 0.12);
      g.check(m.px <= limit, `${at}: the pinned bars take ${m.px} px, at most 12% (${limit} px): ${m.bars.join(', ')}`);
      g.check(m.bandH <= limit && m.rows === 1, `${at}: the state band is one line (${m.bandH} px, ${m.rows} row${m.rows === 1 ? '' : 's'})`);
      g.check(/◆ -?\d+ of \d+/.test(m.text) && m.capitalName, `${at}: the band keeps the capital figure and its name ("${m.text.slice(0, 80)}")`);
    }
  }
  g.check(!s.errors.length, `no page errors (${s.errors.slice(0, 2).join(' | ')})`);
});
