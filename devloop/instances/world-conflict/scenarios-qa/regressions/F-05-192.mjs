// F-05-192 (and F-05-193, F-05-194): at 720x450 in Map mode the map is a 240 px column beside the scene card,
// and a click on a country opened its order menu behind the card: 18% of it showed, every order
// card was covered, and Enter on the focused covered card gave the order. Guard, on a saved Hormuz
// month 1 (the United States), a click on Iran in the map:
//  - at 720x450 in Map mode the menu opens in front of the card and wholly in view; every order card,
//    scrolled into the menu's view, is on top (elementFromPoint at its centre is the card); the focus
//    opens on a card that is on top; while the menu covers the card it is a layer: Tab stays in it and
//    nothing behind it but the Desk switch can take the focus; a confirmation inside it (Strike
//    military targets) shows Give the order, Cancel and the menu's close button on top; the Desk
//    switch still answers (the menu goes, the desk shows); the menu's Dossier opens the dossier the
//    same way, in front of the card and wholly in view (its title and body on top), a layer with only
//    the Desk switch live behind it, and Escape closes it with the focus back on the map;
//  - at 720x450, 1024x768 and 1440x900, Escape from inside the menu closes it and gives the focus back
//    to the map, not to the page (F-05-193); at the two larger sizes the menu still floats beside
//    the click, not a layer (the band stays reachable).
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-192.mjs <outDir> <baseUrl> <apiUrl>
import { args, run } from './_lib.mjs';
import { openAt } from './_keys.mjs';

const { api, base } = args('F-05-192');
const IRAN = [53, 32];

/** Runs in the page: the menu's box, which cards are on top once scrolled into view, the focus. */
const MENU_JS = () => {
  const m = document.querySelector('.map-action-menu');
  if (!m) return null;
  const top = (el) => {
    const r = el.getBoundingClientRect();
    const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!e && (e === el || el.contains(e) || e.contains(el));
  };
  const a = document.activeElement;
  const focusOnTop = !!a && m.contains(a) && top(a);
  const focusIsCard = !!a?.matches('.wc-card-hit');
  const cards = [...m.querySelectorAll('.ord-wrap .wc-card-hit')];
  const covered = cards.filter((c) => {
    c.scrollIntoView({ block: 'nearest' });
    return !top(c);
  }).length;
  m.scrollTop = 0;
  const b = m.getBoundingClientRect();
  const sel = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const outside = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && !e.closest('[inert]') && !m.contains(e));
  return {
    whole: b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5,
    box: `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}`,
    cards: cards.length,
    covered,
    focusOnTop,
    focusIsCard,
    outside: outside.map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 20)),
  };
};

const focusName = (p) =>
  p.evaluate(() => {
    const a = document.activeElement;
    if (!a || a === document.body) return '(the page)';
    if (a.matches('.maplibregl-canvas')) return 'the map';
    return `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24)}"`;
  });

async function openIran(p) {
  await p.waitForFunction(() => !!window.__wcMap, null, { timeout: 15000 });
  await p.waitForTimeout(1500);
  const pt = await p.evaluate((ll) => {
    const m = window.__wcMap;
    const r = m.getContainer().getBoundingClientRect();
    const q = m.project(ll);
    return { x: r.left + q.x, y: r.top + q.y };
  }, IRAN);
  await p.mouse.click(pt.x, pt.y);
  const up = await p.locator('.map-action-menu').first().waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false);
  await p.waitForTimeout(700);
  return up;
}

async function small(g) {
  const L = '720x450 map';
  const { browser, page: p } = await openAt(api, base, { size: '720x450', mode: 'map' }, 0, 'f05192');
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  try {
    if (!g.check(await openIran(p), `${L}: a click on Iran opens its order menu`)) return;
    let m = await p.evaluate(MENU_JS);
    g.check(m.whole, `${L}: the menu is wholly in view (${m.box})`);
    g.check(m.focusIsCard && m.focusOnTop, `${L}: the focus opens on an order card that is on top, so Enter acts on a card the player sees (on a card ${m.focusIsCard}, on top ${m.focusOnTop})`);
    g.check(m.cards >= 4 && m.covered === 0, `${L}: every order card is on top once in the menu's view (${m.covered} of ${m.cards} covered)`);
    g.check(m.outside.length === 1 && /Desk/.test(m.outside[0] ?? ''), `${L}: while it covers the card nothing behind it but the Desk switch can take the focus (${m.outside.length}: ${m.outside.slice(0, 4).join(' | ')})`);
    let inMenu = true;
    for (let i = 0; i < 8 && inMenu; i++) {
      await p.keyboard.press('Tab');
      await p.waitForTimeout(80);
      inMenu = await p.evaluate(() => !!document.activeElement?.closest('.map-action-menu'));
    }
    g.check(inMenu, `${L}: Tab stays in the menu (8 stops; now ${await focusName(p)})`);
    // A confirmation inside the menu: its buttons and the menu's close on top
    const menu = p.locator('.map-action-menu').first();
    let strike = menu.locator('.ord-wrap[data-order-id="airstrike-military"] .wc-card-hit').first();
    if (!(await strike.count())) {
      const more = menu.locator('.mam-more').first();
      if (await more.isVisible().catch(() => false)) {
        await more.click();
        await p.waitForTimeout(500);
      }
      strike = menu.locator('.ord-wrap[data-order-id="airstrike-military"] .wc-card-hit').first();
    }
    // A covered card cannot be pressed (dev): that fails here and the guard goes on
    const pressed = (await strike.count()) && (await strike.scrollIntoViewIfNeeded().then(() => strike.click({ timeout: 3000 })).then(() => true, () => false));
    if (g.check(pressed, `${L}: the menu offers Strike military targets in Iran, and the pointer can press it`)) {
      const face = menu.locator('.ord-confirm[data-confirm]').first();
      const faceUp = await face.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false);
      await p.waitForTimeout(700);
      g.check(faceUp, `${L}: Strike military targets asks for a confirmation in the menu`);
      if (faceUp) {
        const f = await p.evaluate(() => {
          const top = (el) => {
            if (!el) return false;
            const r = el.getBoundingClientRect();
            const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return !!e && (e === el || el.contains(e)) && r.top >= 0 && r.bottom <= innerHeight;
          };
          const m = document.querySelector('.map-action-menu');
          return { go: top(m.querySelector('[data-confirm-go]')), cancel: top(m.querySelector('[data-confirm-cancel]')), close: top(m.querySelector('.mam-close')) };
        });
        g.check(f.go && f.cancel, `${L}: the confirmation's Give the order and Cancel are on top and in view (go ${f.go}, cancel ${f.cancel})`);
        g.check(f.close, `${L}: the menu's close button stays usable while the confirmation asks`);
        await face.locator('[data-confirm-cancel]').click();
        await p.waitForTimeout(500);
      }
    }
    // Escape from inside the menu gives the focus back to the map
    await p.evaluate(() => document.querySelector('.map-action-menu .wc-card-hit')?.focus());
    await p.keyboard.press('Escape');
    await p.waitForTimeout(600);
    const gone = !(await p.locator('.map-action-menu').first().isVisible().catch(() => false));
    g.check(gone && (await focusName(p)) === 'the map', `${L}: Escape closes the menu and the focus goes back to the map (closed ${gone}, focus ${await focusName(p)})`);
    // The menu's Dossier opens the dossier in front of the card, as a layer
    if (await openIran(p)) {
      // Pressed from the page's code: on dev the button itself is covered, which the menu checks above catch
      await p.evaluate(() => document.querySelector('.map-action-menu .mam-dossier')?.click());
      const up = await p.locator('.dossier').first().waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false);
      await p.waitForTimeout(500);
      if (g.check(up, `${L}: the menu's Dossier opens Iran's dossier`)) {
        const d = await p.evaluate(() => {
          const el = document.querySelector('.dossier');
          const b = el.getBoundingClientRect();
          const on = (x, y) => {
            const e = document.elementFromPoint(x, y);
            return !!e && el.contains(e);
          };
          const pts = [[0.5, 0.06], [0.9, 0.06], [0.5, 0.5], [0.85, 0.85]].map(([fx, fy]) => on(b.left + b.width * fx, b.top + b.height * fy));
          const sel = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
          const outside = [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length && !e.closest('[inert]') && !el.contains(e));
          return {
            whole: b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5,
            box: `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}`,
            onTop: pts.filter(Boolean).length,
            focusIn: el.contains(document.activeElement),
            outside: outside.map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 20)),
          };
        });
        g.check(d.whole && d.onTop === 4, `${L}: the dossier is in front of the card and wholly in view (${d.box}, ${d.onTop} of 4 points on top)`);
        g.check(d.focusIn && d.outside.length === 1 && /Desk/.test(d.outside[0] ?? ''), `${L}: the dossier is a layer: the focus in it, only the Desk switch live behind it (focus in ${d.focusIn}; ${d.outside.length}: ${d.outside.slice(0, 4).join(' | ')})`);
        await p.keyboard.press('Escape');
        await p.waitForTimeout(600);
        const shut = !(await p.locator('.dossier').first().isVisible().catch(() => false));
        g.check(shut && (await focusName(p)) === 'the map', `${L}: Escape closes the dossier and the focus goes back to the map (closed ${shut}, focus ${await focusName(p)})`);
      }
    }
    // The Desk switch answers while the menu covers the card
    if (await openIran(p)) {
      await p.locator('[data-desk-switch]').first().click();
      await p.waitForTimeout(900);
      const desk = await p.evaluate(() => window.__wcStore.getState().deskMode === 'desk');
      const left = await p.locator('.map-action-menu').first().isVisible().catch(() => false);
      g.check(desk && !left, `${L}: the Desk switch answers with the menu open (desk ${desk}, menu gone ${!left})`);
    }
    g.check(errors.length === 0, `${L}: no page errors (${errors.slice(0, 2).join(' | ')})`);
  } finally {
    await browser.close();
  }
}

async function large(g, size) {
  const L = `${size} map`;
  const { browser, page: p } = await openAt(api, base, { size, mode: 'map' }, 0, 'f05192l');
  try {
    if (!g.check(await openIran(p), `${L}: a click on Iran opens its order menu`)) return;
    const m = await p.evaluate(MENU_JS);
    g.check(m.whole && m.covered === 0, `${L}: the menu is wholly in view with every card on top once in its view (${m.box}, ${m.covered} of ${m.cards} covered)`);
    g.check(m.outside.length > 1, `${L}: the menu floats beside the click, not a layer: the band stays reachable (${m.outside.length} controls)`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(600);
    g.check((await focusName(p)) === 'the map', `${L}: Escape closes the menu and the focus goes back to the map (${await focusName(p)})`);
  } finally {
    await browser.close();
  }
}

await run('F-05-192', async (g) => {
  try {
    await small(g);
  } catch (e) {
    g.check(false, `720x450 map: threw ${e.message.split('\n').slice(0, 3).join(' ')}`);
  }
  for (const size of ['1024x768', '1440x900']) {
    try {
      await large(g, size);
    } catch (e) {
      g.check(false, `${size} map: threw ${e.message.split('\n').slice(0, 3).join(' ')}`);
    }
  }
});
