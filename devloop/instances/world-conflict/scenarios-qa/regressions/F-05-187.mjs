// F-05-187 (and F-05-179) and the key-by-screen matrix, the month's layers (with F-05-186.mjs for the
// desk's own screens): at 720x450 in Desk and Map mode and on the desk at 1440x900, on a saved Hormuz
// month 1 played by the keyboard, every key passes the common checks of _keys.mjs: under an open layer
// the focus is in it and no desk control behind can take the focus or a Tab stop (the desk is inert);
// with none, the focus is on a control in view, and a new month opens at its top with the focus on its
// first answer in view, only once the layers close.
//  - Ctrl+Enter on a step executes: the result card is up with the focus in it;
//  - the result card: j, k, a number, S, B, Ctrl+Enter change nothing behind it; Tab stays in it;
//  - All the figures, then See everything: the debrief takes the focus (it stayed on the new month's
//    first answer, under the debrief, and the first 19 Tab stops were desk controls: F-05-187); j, k, S,
//    B and Ctrl+Enter change nothing; Tab stays in it; a number and Enter turn its pages; Escape goes back
//    to the result card with the focus in it;
//  - the paper: the same keys change nothing behind it, Tab stays in it, Escape closes it and the new
//    month opens at its top with the focus on its first answer;
//  - month 2: See everything, then the debrief's Next month opens the new month at its top with the
//    focus on its first answer; in month 3 Enter on the result card's Next month, and in month 4 Escape
//    on it, open the new month the same way.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-187.mjs <outDir> <baseUrl> <apiUrl>
import { args, run } from './_lib.mjs';
import { LAYOUTS, always, look, openAt, press, where } from './_keys.mjs';

const { api, base } = args('F-05-187');

async function matrix(g, layout) {
  const L = `${layout.size} ${layout.mode}`;
  const { browser, page: p } = await openAt(api, base, layout, 0, `f05187${layout.mode}`);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const key = async (screen, k, was, expect, wait) => {
    const now = await press(p, k, wait);
    const at = `${L} ${screen} ${k}`;
    always(g, at, was, now);
    if (expect) {
      const [ok, what] = expect(now, was);
      g.check(ok, `${at}: ${what} (${where(now)})`);
    }
    return now;
  };
  // keys that act on the desk change nothing while a layer is up
  const still = (layer) => (n, w) => [n.layer === layer && n.turn === w.turn && n.picks === w.picks && n.skipped === w.skipped && n.orders === w.orders, `nothing changes behind the ${layer}`];
  const seeEverything = async () => {
    const figures = p.locator('.result-overlay').getByRole('button', { name: /All the figures/ }).first();
    if ((await figures.isVisible().catch(() => false)) && (await figures.getAttribute('aria-expanded')) === 'false') await figures.click();
    await p.waitForTimeout(400);
    await p.locator('.result-overlay').getByRole('button', { name: /See everything/ }).first().click();
    await p.waitForTimeout(900);
  };
  // Execute by Ctrl+Enter, from the step's first answer or (byKeys) after a number picked it and the
  // focus went to the strip's Next, as a keyboard player gets there
  const execute = async (screen, byKeys = false) => {
    await p.evaluate(() => {
      window.scrollTo(0, 0);
      document.querySelector('[data-region="item"] article.thing [data-region="answers"] .opt:not(:disabled)')?.focus();
    });
    if (byKeys) await press(p, '1', 500);
    const w = await look(p);
    const n = await key(screen, 'Control+Enter', w, (x) => [x.layer === 'result-overlay' && x.turn === w.turn + 1, 'Ctrl+Enter executes the month: the result card is up'], 3500);
    return n;
  };
  try {
    let s = await execute('month 1, a step');
    for (const k of ['j', 'k', '1', 's', 'b', 'Control+Enter']) s = await key('the result card', k, s, still('result-overlay'), k === 'Control+Enter' ? 2000 : 500);
    for (let i = 0; i < 3; i++) s = await key('the result card', 'Tab', s, (n) => [n.layer === 'result-overlay', 'Tab stays in the result card'], 250);
    // All the figures (where it is folded), then See everything: the debrief
    await seeEverything();
    s = await look(p);
    always(g, `${L} the debrief, opened`, s, s);
    g.check(s.layer === 'debrief', `${L}: See everything opens the debrief (${where(s)})`);
    for (const k of ['j', 'k', 's', 'b', 'Control+Enter']) s = await key('the debrief', k, s, still('debrief'), k === 'Control+Enter' ? 2000 : 500);
    for (let i = 0; i < 4; i++) s = await key('the debrief', 'Tab', s, (n) => [n.layer === 'debrief', 'Tab stays in the debrief'], 250);
    s = await key('the debrief', '2', s, (n) => [n.layer === 'debrief', 'a number turns its pages'], 500);
    s = await key('the debrief', 'Enter', s, (n) => [!!n.layer, 'Enter turns its page'], 600);
    if (s.layer === 'debrief') s = await key('the debrief', 'Escape', s, (n) => [n.layer === 'result-overlay', 'Escape goes back to the result card'], 700);
    // the paper, from the result card
    if (s.layer === 'result-overlay') {
      await p.locator('.result-overlay').getByRole('button', { name: /Read the paper/ }).first().click();
      await p.waitForTimeout(900);
      s = await look(p);
      always(g, `${L} the paper, opened`, s, s);
      g.check(s.layer === 'paper-overlay', `${L}: Read the paper opens the paper (${where(s)})`);
    }
    if (s.layer === 'paper-overlay') {
      for (const k of ['j', 'k', '1', 's', 'b', 'Control+Enter']) s = await key('the paper', k, s, still('paper-overlay'), k === 'Control+Enter' ? 2000 : 500);
      for (let i = 0; i < 3; i++) s = await key('the paper', 'Tab', s, (n) => [n.layer === 'paper-overlay', 'Tab stays in the paper'], 250);
      const before = s;
      s = await key('the paper', 'Escape', s, (n) => [!n.layer && n.turn === before.turn && n.step === 0 && n.sy === 0 && n.onFirst && n.firstIn, 'Escape closes the paper and the new month opens at its top, the focus on its first answer in view'], 1200);
    }
    // a new month once its layers close: at its top, the focus on its first answer in view
    const fresh = (n) => n.step === 0 && n.sy === 0 && n.onFirst && n.firstIn;
    // month 2: See everything, then the debrief's Next month
    s = await execute('month 2, a step');
    g.check(s.layer === 'result-overlay', `${L} month 2: the result card is up (${where(s)})`);
    await seeEverything();
    s = await look(p);
    always(g, `${L} month 2, the debrief`, s, s);
    await p.locator('.debrief').getByRole('button', { name: /^Next month/ }).first().click();
    await p.waitForTimeout(1500);
    const n2 = await look(p);
    always(g, `${L} the debrief's Next month`, s, n2);
    g.check(!n2.layer && fresh(n2), `${L} the debrief's Next month: the new month opens at its top, the focus on its first answer in view (${where(n2)})`);
    // month 3: Enter on the result card's focused control (Next month); month 4: Escape on it
    s = await execute('month 3 (its paper follows the result), the strip\'s Next', true);
    s = await key('the result card', 'Enter', s, (n) => [n.layer ? n.inLayer : fresh(n), 'Enter on Next month opens the new month at its top, the focus on its first answer'], 1500);
    if (s.layer) s = await key(s.layer, 'Escape', s, (n) => [n.layer ? n.inLayer : fresh(n), 'Escape closes the layer onto the new month, the focus on its first answer'], 1500);
    s = await execute('month 4, the strip\'s Next', true);
    s = await key('the result card', 'Escape', s, (n, w) => [n.turn === w.turn && n.picks === w.picks && (n.layer ? n.inLayer : fresh(n)), 'Escape closes the result card onto the new month at its top, the focus on its first answer, and picks nothing'], 1500);
    if (s.layer) s = await key(s.layer, 'Escape', s, (n) => [n.layer ? n.inLayer : fresh(n), 'Escape closes the layer onto the new month, the focus on its first answer'], 1500);
    g.check(errors.length === 0, `${L}: no page errors (${errors.slice(0, 2).join(' | ')})`);
  } finally {
    await browser.close();
  }
}

await run('F-05-187', async (g) => {
  for (const layout of LAYOUTS) {
    try {
      await matrix(g, layout);
    } catch (e) {
      g.check(false, `${layout.size} ${layout.mode}: threw ${e.message.split("\n").slice(0, 4).join(" ")}`);
    }
  }
});
