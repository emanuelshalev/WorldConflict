// F-05-216: on the phone the Map view showed no map. Map mode's band gave way like the desk's
// picture band, and its last step hid the map stage: at 390x844, seed HC-ARE-NOAH1, month 3, State
// then Map selected Map, the desk's chart went and no map was drawn anywhere (main shows the globe
// above the card). Guard, on that seat and month (two months resolved with the default answers), at
// every phone size the game supports (390x844, 390x700, 360x740): State, then Map:
//  - with the State panel open, Map mode has a map: the map stage is shown and its canvas drawn
//    (the screen's full width, at least 100 px tall);
//  - with the State panel closed, the map is in view and on top (elementFromPoint at the middle of
//    the map stage is the map's canvas), and the scene's answers are on the page under it: the map
//    can push them below the fold, as main's globe does, and the last of them (the Skip card)
//    scrolls into view above the bottom bar and on top;
//  - straight from the desk with m (no State), the same;
//  - no page errors.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-216.mjs <outDir> <baseUrl> <apiUrl>
import path from 'node:path';
import { apiSave, args, openSaved, run } from './_lib.mjs';

const { out, api, base } = args('F-05-216');
const SEAT = { flashpointId: 'hormuz-convoy', countryId: 'ARE', seedCode: 'HC-ARE-NOAH1' };
const SIZES = ['390x844', '390x700', '360x740'];

/** Runs in the page: the map stage and its canvas, and whether the map is on top at its middle. */
const MAP_JS = () => {
  const st = document.querySelector('.map-stage');
  const canvas = document.querySelector('.map-stage .maplibregl-canvas');
  const r = st?.getBoundingClientRect();
  const c = canvas?.getBoundingClientRect();
  const shown = !!st && getComputedStyle(st).display !== 'none' && !!r && r.height > 0;
  let onTop = false;
  if (c && c.width > 0 && c.height > 0) {
    const y = Math.min(innerHeight - 1, Math.max(0, c.top + c.height / 2));
    const e = document.elementFromPoint(c.left + c.width / 2, y);
    onTop = !!e && (e === canvas || !!e.closest('.map-stage'));
  }
  return {
    mode: window.__wcStore?.getState().deskMode,
    shown,
    canvas: c ? [Math.round(c.width), Math.round(c.height)] : [0, 0],
    inView: !!c && c.top >= -0.5 && c.top + 40 <= innerHeight,
    onTop,
    answers: document.querySelectorAll('.map-month [data-region="answers"] .opt, .map-month .skipopt').length,
    band: (document.querySelector('.map-month')?.className.match(/band-(\d)/) ?? [])[1] ?? '0',
  };
};

await run('F-05-216', async (g) => {
  const sv = await apiSave(api, 2, SEAT, 'f05216');
  for (const size of SIZES) {
    const [w] = size.split('x').map(Number);
    for (const via of ['state', 'key']) {
      const at = `${size} month 3, ${via === 'state' ? 'State then Map' : 'Map from the desk'}`;
      const { browser, page: p, errors } = await openSaved(base, size, sv);
      try {
        if (via === 'state') {
          const state = p.getByRole('button', { name: /^State\b/ }).first();
          g.check(await state.isVisible().catch(() => false), `${at}: the State button is on the phone's top line`);
          await state.click().catch(() => {});
          await p.waitForTimeout(600);
          await p.getByRole('tab', { name: /^Map\b/ }).first().click();
          await p.waitForTimeout(1800);
          const open = await p.evaluate(MAP_JS);
          g.check(open.mode === 'map', `${at}: Map is selected (${open.mode})`);
          g.check(open.shown && open.canvas[0] >= w - 1 && open.canvas[1] >= 100, `${at}, the State panel open: the map is drawn (stage shown ${open.shown}, canvas ${open.canvas.join('x')}, band ${open.band})`);
          await p.keyboard.press('Escape');
          await p.waitForTimeout(900);
        } else {
          await p.keyboard.press('m');
          await p.waitForTimeout(1800);
        }
        const m = await p.evaluate(MAP_JS);
        const tag = via === 'state' ? `${at}, the State panel closed` : at;
        g.check(m.mode === 'map', `${tag}: Map is selected (${m.mode})`);
        g.check(m.shown && m.canvas[0] >= w - 1 && m.canvas[1] >= 100, `${tag}: the map is drawn (stage shown ${m.shown}, canvas ${m.canvas.join('x')}, band ${m.band})`);
        g.check(m.inView && m.onTop, `${tag}: the map is in view and on top (in view ${m.inView}, on top ${m.onTop})`);
        g.check(m.answers >= 2, `${tag}: the scene's answers are on the page under the map (${m.answers})`);
        const last = await p.evaluate(() => {
          const opts = [...document.querySelectorAll('.map-month [data-region="answers"] .opt, .map-month .skipopt')];
          const el = opts.at(-1);
          if (!el) return 'no answer';
          el.scrollIntoView({ block: 'center' });
          const r = el.getBoundingClientRect();
          const bar = document.querySelector('.ph-bottom')?.getBoundingClientRect();
          const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          if (bar && r.bottom > bar.top + 1) return `under the bar (${Math.round(r.bottom)} > ${Math.round(bar.top)})`;
          return e && el.contains(e) ? '' : 'covered';
        });
        g.check(!last, `${tag}: the last answer scrolls into view above the bottom bar (${last || 'yes'})`);
        await p.screenshot({ path: path.join(out, `${size}-${via}.png`) });
        g.check(errors.length === 0, `${at}: no page errors (${errors.slice(0, 2).join(' | ')})`);
      } finally {
        await browser.close();
      }
    }
  }
});
