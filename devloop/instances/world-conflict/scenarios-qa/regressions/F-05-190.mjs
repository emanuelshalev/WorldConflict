// F-05-190 and the layer matrix, the game's overlays (with F-05-187.mjs for the month's result card,
// debrief and paper): every layer over the game takes the focus, keeps Tab inside, leaves nothing
// behind it that can take the focus (the rest inert), and gives the focus back when Escape closes it.
// At 720x450 in Desk and Map mode and on the desk at 1440x900, on a saved Hormuz month 2:
//  - Menu and each of its pages (Cabinet, World, Chronicle, Codex, Settings, Save and load), the
//    capital panel, Your country, the score's explanation, the Plan's review list where the Plan is a
//    bar, How much? where a card shows it (it folds away below 2560x1440, checked there), and the map
//    guide in Map mode;
//  - the end-of-game reveal, at 720x450 and at 1440x900 (month 12 executed): the focus in it, 21 Tab
//    stops all inside it, nothing of the game behind reachable (15 of 21 stops were hidden game
//    controls, Menu among them: F-05-190).
// A layer is where the focus is; each check names what it opened. KEYS_LAYOUTS (see _keys.mjs) and
// F05190_ONLY=overlays|reveal run a part while iterating; the registry runs all.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-190.mjs <outDir> <baseUrl> <apiUrl>
import { args, run } from './_lib.mjs';
import { LAYOUTS, openAt } from './_keys.mjs';

const { api, base } = args('F-05-190');
const only = (part) => !process.env.F05190_ONLY || process.env.F05190_ONLY === part;
const LAYER = '[role="dialog"], [role="alertdialog"], [role="menu"], .sb-cap-panel, .sb-country-pop, .sb-sheet, .map-guide, .plan-panel, [data-how-much], .rv-root';

/** Runs in the page: the open layer (where the focus is), and what outside it can still take the focus. */
const state = (page, openerSel) =>
  page.evaluate(
    ([LAYER, openerSel]) => {
      const a = document.activeElement;
      const onBody = !a || a === document.body || a === document.documentElement;
      const root = onBody ? null : a.closest(LAYER);
      const opener = openerSel ? [...document.querySelectorAll(openerSel)].find((e) => e.getClientRects().length) ?? null : null;
      const sel = 'button:not([disabled]), a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
      const outside = [...document.querySelectorAll(sel)].filter((el) => el.getClientRects().length && !el.closest('[inert]') && !(root && root.contains(el)) && !(opener && opener.contains(el)));
      return {
        layer: root ? String(root.className || root.getAttribute('role') || 'layer').split(' ')[0] || 'layer' : '',
        onBody,
        onOpener: !!opener && a === opener,
        outside: outside.length,
        sample: outside.slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24)}"`),
        focus: onBody ? '(the page)' : `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30)}"`,
      };
    },
    [LAYER, openerSel],
  );

/** Opens a layer, checks it holds the focus and Tab with nothing reachable behind, closes it by Escape. */
async function layer(g, p, at, { open, opener, back = opener, tabs = 4 }) {
  const ok = await open();
  if (!ok) return false;
  await p.waitForTimeout(500);
  let s = await state(p, opener);
  g.check(!!s.layer, `${at}: opening it puts the focus in it (${s.focus})`);
  g.check(s.outside === 0, `${at}: nothing behind it can take the focus (${s.outside} reachable: ${s.sample.join(' | ')})`);
  const first = s.layer;
  for (let i = 0; i < tabs; i++) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(120);
    s = await state(p, opener);
    if (s.layer !== first) break;
  }
  g.check(!!first && s.layer === first, `${at}: Tab stays in it (${tabs} stops; now ${s.focus})`);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
  s = await state(p, back);
  g.check(!s.onBody && (back ? s.onOpener : true), `${at}: Escape closes it and the focus goes back${back ? ' to what opened it' : ''} (${s.focus})`);
  // whatever Escape left, the next layer starts from the desk
  await p.evaluate(() => {
    const st = window.__wcStore.getState();
    window.__wcStore.setState({ drawer: null, activeModal: null });
    if (st.showChronicle) window.__wcStore.setState({ showChronicle: false });
  });
  await p.waitForTimeout(150);
  return true;
}

/** Clicks the first visible match; false when none is on screen (the layer is not offered there). */
const click = (p, sel) => async () => {
  const all = p.locator(sel);
  for (let i = 0, n = await all.count(); i < n; i++) {
    if (!(await all.nth(i).isVisible().catch(() => false))) continue;
    await all.nth(i).click();
    return true;
  }
  return false;
};

async function overlays(g, layout) {
  const L = `${layout.size} ${layout.mode}`;
  const { browser, page: p } = await openAt(api, base, layout, 1, `f05190${layout.mode}`);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await layer(g, p, `${L} Menu`, { open: click(p, '.sb-menu-btn'), opener: '.sb-menu-btn' });
    for (const page of ['Cabinet', 'World', 'Chronicle', 'Codex', 'Settings', 'Save and load']) {
      const open = async () => {
        if (!(await click(p, '.sb-menu-btn')())) return false;
        await p.waitForTimeout(250);
        await p.locator('.sb-menu-pop').getByRole('button', { name: new RegExp(`^${page}`) }).first().click();
        return true;
      };
      const did = await layer(g, p, `${L} Menu, ${page}`, { open, opener: '.sb-menu-btn' });
      g.check(did, `${L} Menu, ${page}: reached`);
    }
    g.check(await layer(g, p, `${L} the capital panel`, { open: click(p, '.sb-cap'), opener: '.sb-cap' }), `${L} the capital panel: reached`);
    await layer(g, p, `${L} Your country`, { open: click(p, '.sb-country-btn'), opener: '.sb-country-btn' });
    // The score sits in the band where it is wide, else in Your country (opened over it there)
    const score = async () => {
      if (await click(p, '.state-band > * .sb-score:not(.sb-country-pop .sb-score)')()) return true;
      if (!(await click(p, '.sb-country-btn')())) return false;
      await p.waitForTimeout(300);
      return click(p, '.sb-country-pop .sb-score')();
    };
    const sc = await layer(g, p, `${L} the score's explanation`, { open: score, opener: '.sb-score' });
    if (layout.size === '1440x900') g.check(sc, `${L} the score's explanation: reached`);
    if (await p.locator('.sb-country-pop').isVisible().catch(() => false)) {
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
    }
    await layer(g, p, `${L} the Plan's review list`, { open: click(p, '.pbar-review'), opener: '.pbar-review' });
    await layer(g, p, `${L} How much?`, { open: click(p, '[data-region="item"] .ans-flip'), opener: '[data-region="item"] .ans-flip', tabs: 2 });
    if (layout.size === '2560x1440') g.check(await p.locator('[data-region="item"] .ans-flip').first().isVisible().catch(() => false), `${L} How much?: reached`);
    if (layout.mode === 'map') g.check(await layer(g, p, `${L} the map guide`, { open: click(p, 'button[title^="Map guide"]'), opener: 'button[title^="Map guide"]', tabs: 2 }), `${L} the map guide: reached`);
    g.check(errors.length === 0, `${L}: no page errors (${errors.slice(0, 2).join(' | ')})`);
  } finally {
    await browser.close();
  }
}

/** Month 12 executed by keys: the result, then the reveal over the game. */
async function reveal(g, size) {
  const L = `${size} the reveal`;
  const { browser, page: p } = await openAt(api, base, { size, mode: 'desk' }, 11, `f05190rv`);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.evaluate(() => document.querySelector('[data-region="item"] article.thing [data-region="answers"] .opt:not(:disabled)')?.focus());
    await p.keyboard.press('Control+Enter');
    await p.waitForTimeout(3500);
    // the month's result and its paper, closed by Escape, then the end screen opens the reveal
    for (let i = 0; i < 4 && !(await p.locator('.rv-root').isVisible().catch(() => false)); i++) {
      if (await p.locator('[role="dialog"][aria-modal="true"]').first().isVisible().catch(() => false)) await p.keyboard.press('Escape');
      await p.waitForTimeout(2500);
    }
    const up = await p.locator('.rv-root').waitFor({ timeout: 15000 }).then(() => true, () => false);
    g.check(up, `${L}: the reveal opens over the game`);
    if (!up) return;
    await p.waitForTimeout(800);
    let s = await state(p, null);
    g.check(s.layer === 'rv-root', `${L}: the focus is in the reveal (${s.focus})`);
    g.check(s.outside === 0, `${L}: nothing of the game behind can take the focus (${s.outside} reachable: ${s.sample.join(' | ')})`);
    let behind = 0;
    let firstOut = '';
    for (let i = 0; i < 21; i++) {
      await p.keyboard.press('Tab');
      await p.waitForTimeout(80);
      s = await state(p, null);
      if (s.layer !== 'rv-root') {
        behind++;
        firstOut ||= s.focus;
      }
    }
    g.check(behind === 0, `${L}: all 21 Tab stops are in the reveal (${behind} were not${firstOut ? `, first ${firstOut}` : ''})`);
    g.check(errors.length === 0, `${L}: no page errors (${errors.slice(0, 2).join(' | ')})`);
  } finally {
    await browser.close();
  }
}

await run('F-05-190', async (g) => {
  if (only('overlays'))
    // How much? shows only where the scene does not fold: on the desk at 2560x1440
    for (const layout of [...LAYOUTS, ...(process.env.KEYS_LAYOUTS ? [] : [{ size: '2560x1440', mode: 'desk' }])]) {
      try {
        await overlays(g, layout);
      } catch (e) {
        g.check(false, `${layout.size} ${layout.mode}: threw ${e.message.split('\n').slice(0, 3).join(' ')}`);
      }
    }
  if (only('reveal'))
    for (const size of [...new Set(LAYOUTS.map((l) => l.size))]) {
      try {
        await reveal(g, size);
      } catch (e) {
        g.check(false, `${size} the reveal: threw ${e.message.split('\n').slice(0, 3).join(' ')}`);
      }
    }
});
