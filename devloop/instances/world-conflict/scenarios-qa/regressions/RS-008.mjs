// RS-008 (CEO playtest of iter-3 on a large monitor, D-80): "with a wide screen there is a central
// piece with wasted space on the sides ... it is unclear that such things exist and a player may
// miss them ... that section [political capital] is scrolling within a tiny space". The layout
// audit (devloop/kit/layout-audit.mjs, config ../../layout-audit.config.mjs) measures inner scroll
// regions, controls and month items below the fold, page scroll, used width, cut-off and covered
// controls, and whether every listed region is on screen or collapsed into a visible counted summary.
// States: month 1 desk, the result card after Execute, month 2 Desk mode, month 2 Map mode.
// Iteration 5, the layout ruling: 390x700 in the phone session, a wheel over the scene at 720x450
// scrolls the page, and "How much?" opens from Background where the scene folds.
// Iteration 5 (design review 4.4 and 8.3 B3, the advocate's third change): the decision scenes (the
// crisis, the mission move, the one more card) each also with Background open and with "How much?"
// open, at 720x450, 1024x768, 390x844 and 1440x900, measured with the same rules (the three
// keyboard and pinned checks among them). An opened state drops only the first-focus rule, which is
// about a scene arriving: the walk starts from the control that opened it.
// Iteration 5 (the integrated design review): "Recommended" in view at 720x450 and on the phone, one
// Next on the phone (the bar's), and Background at 1024x768 and 1440x900 a sheet over the chart beside
// the panel, its first paragraph whole in view, no answer under it.
// Iteration 5 (the fix before Verify): "Recommended" in view at 1024x768, 1366x768 and 1440x900 too
// (the desk's folded panel, B3-a), and the worst case of the first view: the Hormuz seat's month 1
// call (seed code HC-USA-BEN01, the longest call in the seats' first months) at 720x450, 390x700 and
// 390x844, every answer and the Skip card in the first view, and "Recommended" at the desk widths.
// The audit counts a control as in view when its centre is; these sizes also check every answer and
// the Skip card whole above the fold (the panel's foot, the phone's bar), which the centre rule let pass.
// Viewports: 3440x1440 (the CEO's screen, 100% zoom, reported first as "CEO"), 390x844 (phone),
// 1024x768 (tablet), and one desktop session resized through 1366x768, 1440x900, 1920x1080,
// 2560x1440, 3440x1440 and 3840x2160.
// Seat: the control seed code CA-USA-OLIV1 (scenarios.yaml control: olivia), never today's daily.
// Registry: a normal guard since the iteration-4 layout (design-layout.md) shipped; the iter-3
// baseline is in the registry note. Artifacts: <outDir>/layout-audit.json, layout-audit.txt, screenshots.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/RS-008.mjs <outDir> <baseUrl> <apiUrl>
import path from 'node:path';
import { auditViewports, printAudit, writeReport } from '../../../../kit/layout-audit.mjs';
import cfg from '../../layout-audit.config.mjs';
import { args, run, startGame, toPhoneReview } from './_lib.mjs';

const { out, base } = args('RS-008');
const SEAT = { flashpointId: 'caracas-after-maduro', countryId: 'USA', title: 'Caracas After Maduro', seedCode: 'CA-USA-OLIV1' };
// The worst case of the first view: the longest call in the seats' first months (scenarios.yaml control: ben)
const HORMUZ = { flashpointId: 'hormuz-convoy', countryId: 'USA', title: 'Hormuz Convoy', seedCode: 'HC-USA-BEN01' };
const WORST = [
  { device: 'phone', viewports: [{ width: 390, height: 700, label: 'small phone' }, { width: 390, height: 844, label: 'phone' }] },
  { device: 'desktop', viewports: [{ width: 720, height: 450, label: 'short' }, { width: 1024, height: 768, label: 'tablet' }, { width: 1366, height: 768, label: 'laptop' }, { width: 1440, height: 900, label: 'laptop' }] },
];

// The layout ruling 2.1: the small phone 390x700 is measured here too (it is not in the config)
const SESSIONS = [
  { device: 'phone', viewports: [...cfg.viewports.filter((v) => v.width === 390), { width: 390, height: 700, label: 'small phone' }] },
  { device: 'tablet', viewports: cfg.viewports.filter((v) => v.width === 1024) },
  // The short screen 720x450 is a keyboard player's laptop window (Victor): the desktop session
  { device: 'desktop', viewports: cfg.viewports.filter((v) => v.width >= 1366 || v.label === 'short') },
];

/** Close transient layers a player would dismiss (none expected; the coach bubble stays: it is part of the layout). */
async function settle(page) {
  await page.waitForTimeout(300);
}

async function toResult(s) {
  const p = s.page;
  await toPhoneReview(p);
  await s.click(/^Choose all recommended/i, { timeout: 1500 });
  if (!(await s.click(/Execute month/i, { timeout: 12000 }))) throw new Error('Execute month not clickable');
  await p.locator('.result-card .rc-next').first().waitFor({ state: 'visible', timeout: 30000 });
  await p.waitForTimeout(1500);
}

async function toDesk(s) {
  const p = s.page;
  const exec = p.getByRole('button', { name: /Execute month/i }).first();
  const phoneNext = p.locator('.ph-bottom .ph-next').first();
  for (let i = 0; i < 14; i++) {
    if (await exec.click({ trial: true, timeout: 800 }).then(() => true, () => false)) break;
    if (await phoneNext.click({ trial: true, timeout: 300 }).then(() => true, () => false)) break;
    const moved =
      (await s.click(/To your desk|Next month|Continue|Done/i, { timeout: 800 })) ||
      (await p
        .locator('button.primary, .wc-btn.primary')
        .last()
        .click({ timeout: 1200 })
        .then(() => true, () => false));
    if (!moved) await s.key('Escape');
  }
  await p.waitForTimeout(1200);
}

async function toMap(page) {
  await page.keyboard.press('m');
  await page.waitForTimeout(800);
  if (!(await page.locator('.map-month').isVisible().catch(() => false))) {
    await page.getByRole('tab', { name: /^Map\b/ }).first().click().catch(() => {});
    await page.waitForTimeout(800);
  }
  // Map mode: the Thing card (or the phone page) and the Plan in its form
  return page.locator('.map-month').isVisible().catch(() => false);
}


/** The sizes the decision states are measured at (design review 3, item 13). */
/** The strip's one line (720x450, integration review): the count's title whole, nothing past the
 *  strip's edge, every button inside the window; and the scene's caption on the chart opaque. */
const stripLine = (page) =>
  page.evaluate(() => {
    const bar = document.querySelector('.month-bar');
    const b = bar?.querySelector('.mb-where b');
    const cap = document.querySelector('.game.is-low .thing .th-sit');
    const bg = cap ? getComputedStyle(cap).backgroundColor : '';
    const a = /rgba\([^)]*,\s*([\d.]+)\)/.exec(bg);
    const why = [];
    if (!bar) why.push('no strip');
    else {
      if (!b || b.clientWidth < 8 || b.scrollWidth > b.clientWidth + 1) why.push(`the title is cut (${b ? `${b.scrollWidth} of ${b.clientWidth} px` : 'none'})`);
      if (bar.scrollWidth > bar.clientWidth + 1) why.push(`the strip overflows (${bar.scrollWidth} of ${bar.clientWidth} px)`);
      const out = [...bar.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().width > 0 && x.getBoundingClientRect().right > Math.min(innerWidth, bar.getBoundingClientRect().right) + 1);
      if (out.length) why.push(`${out.map((x) => x.getAttribute('aria-label') || x.textContent.trim()).join(', ')} past the edge`);
    }
    return { title: (b?.textContent ?? '').trim(), why: why.join('; '), alpha: cap ? (a ? Number(a[1]) : 1) : -1 };
  });

const DECISION_SIZES = new Set(['720x450', '1024x768', '390x844', '390x700', '1440x900']);
// "Recommended" is checked at these (the small sizes and the desk's folded panel)
const REC_SIZES = new Set([...DECISION_SIZES, '1366x768']);
/** An opened state: the same rules but the arrival's first focus. */
const OPENED = { ...cfg.game, rules: cfg.game.rules.filter((r) => r.check !== 'first-focus') };
/** The phone's Map mode: the map stays above the card at 112 px (F-05-216: the band's last step hid
 *  it, where main shows the globe above the card), so the answers may lie below the fold there as on
 *  main; F-05-216.mjs checks they are on the page and come into view above the bar. */
const PHONE_MAP = { ...cfg.game, rules: cfg.game.rules.filter((r) => r.id !== 'answers-in-first-view' && r.id !== 'answers-not-covered') };

const visible = (loc) => loc.isVisible().catch(() => false);

/** Background, in the same place on every scene; returns whether it opened. */
async function openBackground(page) {
  const b = page.getByRole('button', { name: /^Background\b/ }).first();
  if (!(await visible(b))) return false;
  if ((await b.getAttribute('aria-expanded')) !== 'true') await b.click().catch(() => {});
  await page.waitForTimeout(350);
  return (await b.getAttribute('aria-expanded').catch(() => null)) !== 'false';
}

async function closeBackground(page) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  const b = page.getByRole('button', { name: /^Background\b/ }).first();
  if ((await b.getAttribute('aria-expanded').catch(() => null)) === 'true') await b.click().catch(() => {});
  await page.waitForTimeout(250);
}

/**
 * "How much?" on the first answer that has it; where the scene folds (the phone, 720x450, the
 * desk's fit 2 and 3) it is a section of Background (the layout ruling 1): Background opens with it.
 * Returns whether it opened.
 */
async function openHowMuch(page) {
  const h = page.locator('[data-region="answers"]').getByRole('button', { name: /How much\?/ }).first();
  if (await visible(h)) {
    await h.click().catch(() => {});
    await page.waitForTimeout(350);
    return true;
  }
  if (!(await openBackground(page))) return false;
  return visible(page.locator('[data-how-much-bg]').first());
}

async function closeHowMuch(page) {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
}

/** The next scene of the month (Next, or the keyboard's j). */
async function nextScene(page) {
  const n = page.getByRole('button', { name: /^Next\b/ }).first();
  if (await visible(n)) await n.click().catch(() => {});
  else await page.keyboard.press('j');
  await page.waitForTimeout(700);
}

/** How many recommended cards the small sizes showed their line on (the guard must have seen some). */
let recsSeen = 0;

/**
 * The small sizes and the desk's folded panel (the integrated review, the fix before Verify):
 * "Recommended" stays in view on every recommended card (B3-a, its short line), every answer and the
 * Skip card whole in the first view (above the panel's foot and the phone's bar, stricter than the
 * audit's centre rule), and on the phone one Next in view, the bottom bar's.
 */
async function smallSceneChecks(g, page, name, sizes) {
  for (const v of sizes.filter((x) => REC_SIZES.has(`${x.width}x${x.height}`))) {
    await page.setViewportSize({ width: v.width, height: v.height });
    await page.waitForTimeout(450);
    // the first view, as the audit measures it: the page (the phone's scroller) at its top
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      document.querySelector('.game')?.scrollTo({ top: 0 });
    });
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const recs = [...document.querySelectorAll('[data-region="answers"] [data-rec]')];
      const inView = (q) => q.width > 0 && q.height > 0 && q.top >= 0 && q.bottom <= innerHeight;
      const shown = recs.filter((e) => inView(e.getBoundingClientRect()));
      // the forward controls: a Next by its words, the scene's own (data-next) and the bar's (its last step reads Review your month)
      const nexts = [...document.querySelectorAll('button')].filter((b) => (/^Next\b/.test(b.textContent.trim()) || b.matches('[data-next], .ph-next')) && b.offsetParent !== null && inView(b.getBoundingClientRect()));
      // the fold: the window, the phone's bottom bar, the desk's panel foot (the short screen's panel may end above the window's)
      const ans = document.querySelector('[data-region="answers"]');
      const bar = document.querySelector('.ph-bottom');
      const panel = document.querySelector('.desk-panel');
      const fold = Math.min(innerHeight, bar ? bar.getBoundingClientRect().top : Infinity, panel && !bar ? panel.getBoundingClientRect().bottom : Infinity);
      const end = ans ? Math.round(ans.getBoundingClientRect().bottom) : null;
      return { recs: recs.length, shown: shown.length, nexts: nexts.map((b) => b.className.split(' ').slice(-1)[0]), end, fold: Math.round(fold) };
    });
    if (r.end !== null) g.check(r.end <= r.fold + 1, `${name} ${v.width}x${v.height}: every answer and the Skip card whole in the first view (they end at ${r.end} of ${r.fold})`);
    if (r.recs) {
      recsSeen += r.shown;
      g.check(r.shown === r.recs, `${name} ${v.width}x${v.height}: "Recommended" in view on every recommended card (${r.shown} of ${r.recs})`);
    }
    if (v.width <= 700) g.check(r.nexts.length === 1 && r.nexts[0] === 'ph-next', `${name} ${v.width}x${v.height}: one Next in view on the phone, the bar's (${r.nexts.join(', ') || 'none'})`);
  }
}

/**
 * Background at 1024 to 1599 wide (the integrated review): a sheet over the chart beside the panel,
 * its first paragraph whole in view and no answer under it.
 */
async function sheetChecks(g, page, name, sizes) {
  for (const v of sizes.filter((x) => x.width > 700 && x.width < 1600 && x.height > 560)) {
    await page.setViewportSize({ width: v.width, height: v.height });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const bg = document.querySelector('.desk-panel .sc-bg');
      const p0 = bg?.querySelector('p');
      const panel = document.querySelector('.desk-panel')?.getBoundingClientRect();
      if (!bg || !p0 || !panel) return { why: 'no Background text' };
      const a = p0.getBoundingClientRect();
      const b = bg.getBoundingClientRect();
      const whole = a.height > 0 && a.top >= Math.max(0, b.top - 1) && a.bottom <= Math.min(innerHeight, b.bottom + 1) && a.left >= 0 && a.right <= innerWidth;
      const under = [...document.querySelectorAll('[data-region="answers"] .opt, [data-region="answers"] [data-skip]')].filter((o) => {
        const q = o.getBoundingClientRect();
        return q.width > 0 && !(b.right <= q.left || b.left >= q.right || b.bottom <= q.top || b.top >= q.bottom);
      });
      return { whole, under: under.length, beside: b.left >= panel.right - 1, at: `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}` };
    });
    g.check(!r.why && r.whole && r.under === 0 && r.beside, `${name}+bg ${v.width}x${v.height}: Background opens over the chart beside the panel, its first paragraph whole in view, no answer under it (${r.why ?? `${r.at}, ${r.whole ? 'text whole' : 'text cut'}, ${r.under} answers under it`})`);
  }
}

/** The scene on screen, its Background and its "How much?", at the decision sizes of this session. */
/**
 * The Skipped status (month 1's first scene): Skip (the scene stays, nothing advances by itself:
 * F-05-146), its status readable on the paper (text against the colour behind it, 4.5 to 1 at
 * least), then Undo brings the answers back.
 */
async function skipStatusCheck(g, page, name) {
  const skip = page.locator('[data-region="answers"] [data-skip]').first();
  if (!(await visible(skip))) return;
  await skip.click();
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => {
    const st = [...document.querySelectorAll('.v5-scene .skip-status')].find((e) => e.offsetParent !== null);
    if (!st) return null;
    const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
    const lum = ([r, gg, b]) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b);
    };
    let bg = null;
    for (let e = st; e && !bg; e = e.parentElement) {
      const c = rgb(getComputedStyle(e).backgroundColor);
      if (c.length >= 3 && (c.length < 4 || c[3] > 0.5)) bg = c;
    }
    const worst = [st.querySelector('p'), st.querySelector('p b')].filter(Boolean).map((t) => {
      const fg = rgb(getComputedStyle(t).color);
      const [hi, lo] = [lum(fg), lum(bg ?? [255, 255, 255])].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    });
    return { ratio: Math.min(...worst), text: st.textContent.trim().slice(0, 60) };
  });
  g.check(!!r && r.ratio >= 4.5, `${name} ${page.viewportSize()?.width}x${page.viewportSize()?.height}: the Skipped status reads on the paper (${r ? r.ratio.toFixed(1) + ' to 1, "' + r.text + '"' : 'no status after Skip'})`);
  const undo = page.locator('.v5-scene .skip-status button').first();
  if (await visible(undo)) await undo.click();
  await page.waitForTimeout(700);
  g.check(await visible(page.locator('[data-region="answers"] [data-skip]').first()), `${name}: Undo brings the Skip card back`);
}

async function decisionStates(g, s, name, audit, viewports) {
  const sizes = viewports.filter((v) => DECISION_SIZES.has(`${v.width}x${v.height}`));
  if (!sizes.length) return [];
  const seen = [];
  await smallSceneChecks(g, s.page, name, viewports);
  await s.page.setViewportSize({ width: sizes[0].width, height: sizes[0].height });
  await s.page.waitForTimeout(500);
  if (name === 'month-1') await skipStatusCheck(g, s.page, name);
  if (await openBackground(s.page)) {
    await sheetChecks(g, s.page, name, sizes);
    await audit(`${name}+bg`, OPENED, sizes);
    seen.push('bg');
    await closeBackground(s.page);
  }
  if (await openHowMuch(s.page)) {
    await audit(`${name}+how`, OPENED, sizes);
    seen.push('how');
    await closeHowMuch(s.page);
  }
  return seen;
}

const rows = [];
await run('RS-008', async (g, track) => {
  // RS008_ONLY=desktop (or phone, tablet) runs one session while iterating; the registry runs all,
  // the three sessions side by side (each its own browser context), so the guard ends in the time of
  // its longest session
  await Promise.all(SESSIONS.filter((x) => !process.env.RS008_ONLY || x.device === process.env.RS008_ONLY).map(async ({ device, viewports }) => {
    const s = track(await startGame({ variant: `rs008-${device}`, device, out: path.join(out, device), base, seat: SEAT }));
    const shots = path.join(out, 'shots');
    const audit = async (name, config, vps = viewports) => {
      const r = await auditViewports(s.page, { config, viewports: vps, out: shots, name, before: settle });
      rows.push(...r);
      return r;
    };
    const decisionSizes = viewports.filter((v) => DECISION_SIZES.has(`${v.width}x${v.height}`));
    const answersShown = () => visible(s.page.locator('[data-region="answers"]').first());
    // The scenes after the first: Next, then the scene and its opened states at the decision sizes
    const laterScenes = async (month, from) => {
      for (let step = from; step <= 3 && decisionSizes.length; step++) {
        await nextScene(s.page);
        if (!(await answersShown())) break;
        await audit(`${month}-step${step}`, cfg.game, decisionSizes);
        await decisionStates(g, s, `${month}-step${step}`, audit, viewports);
      }
    };
    await audit('month-1', cfg.game);
    // The short screen's page scrolls by wheel (the layout ruling 2.7: body overflow hid it)
    if (viewports.some((v) => v.label === 'short')) {
      await s.page.setViewportSize({ width: 720, height: 450 });
      await s.page.waitForTimeout(500);
      // The strip's one line keeps its title whole ("1 of 3"), and the scene's caption on the chart's
      // foot hides the chart under it, so no place label reads through its text (integration review)
      const foot = await stripLine(s.page);
      g.check(!foot.why, `720x450 month 1: the strip holds its count and every button on its line (${foot.why || foot.title.slice(0, 40)})`);
      g.check(foot.alpha === 1, `720x450: the scene's caption on the chart is opaque (background alpha ${foot.alpha})`);
      await s.page.mouse.move(480, 300);
      await s.page.mouse.wheel(0, 300);
      await s.page.waitForTimeout(500);
      const y = await s.page.evaluate(() => window.scrollY);
      g.check(y > 0, `720x450: a wheel over the scene scrolls the page (scrollY ${y})`);
      await s.page.evaluate(() => window.scrollTo(0, 0));
      await s.page.waitForTimeout(300);
    }
    g.check(!decisionSizes.length || (await decisionStates(g, s, 'month-1', audit, viewports)).length === 2, `${device}: month 1's crisis opens Background and "How much?"`);
    await laterScenes('month-1', 2);
    await toResult(s);
    await audit('result-card', cfg.result);
    await toDesk(s);
    // Month 2 has three steps (a call month): the short screen's strip still holds them all
    if (viewports.some((v) => v.label === 'short')) {
      await s.page.setViewportSize({ width: 720, height: 450 });
      await s.page.waitForTimeout(500);
      const line = await stripLine(s.page);
      g.check(!line.why, `720x450 month 2: the strip holds its count and every button on its line (${line.why || line.title.slice(0, 40)})`);
    }
    await audit('month-2-desk', cfg.game);
    await decisionStates(g, s, 'month-2-desk', audit, viewports);
    await laterScenes('month-2', 2);
    g.check(await toMap(s.page), `${device}: Map mode opens`);
    await audit('month-2-map', device === 'phone' ? PHONE_MAP : cfg.game);
    g.check(s.errors.length === 0, `${device}: no page errors (${s.errors.slice(0, 2).join(' | ')})`);
  }));
  // The worst case of the first view: the Hormuz seat's month 1 call, its answers and Skip card in
  // the first view (the audit) and "Recommended" in view, beside the three sessions
  await Promise.all(WORST.filter((x) => !process.env.RS008_ONLY || x.device === process.env.RS008_ONLY).map(async ({ device, viewports }) => {
    const s = track(await startGame({ variant: `rs008-hormuz-${device}`, device, out: path.join(out, `hormuz-${device}`), base, seat: HORMUZ }));
    const r = await auditViewports(s.page, { config: cfg.game, viewports, out: path.join(out, 'shots'), name: 'hormuz-month-1', before: settle });
    rows.push(...r);
    await smallSceneChecks(g, s.page, 'hormuz-month-1', viewports);
    g.check(s.errors.length === 0, `hormuz ${device}: no page errors (${s.errors.slice(0, 2).join(' | ')})`);
  }));
  // The CEO's screen first (every state), then by state and viewport width
  const order = ['month-1', 'month-1+bg', 'month-1+how', 'month-1-step2', 'month-1-step2+bg', 'month-1-step2+how', 'result-card', 'month-2-desk', 'month-2-desk+bg', 'month-2-desk+how', 'month-2-step2', 'month-2-step2+bg', 'month-2-step2+how', 'month-2-step3', 'month-2-step3+bg', 'month-2-step3+how', 'month-2-map', 'hormuz-month-1'];
  rows.sort((a, b) => (a.label === 'CEO' ? 0 : 1) - (b.label === 'CEO' ? 0 : 1) || order.indexOf(a.name) - order.indexOf(b.name) || Number.parseInt(a.viewport, 10) - Number.parseInt(b.viewport, 10));
  g.check(!!process.env.RS008_ONLY || recsSeen > 0, `the small sizes showed "Recommended" on ${recsSeen} cards in all (some must be seen)`);
  writeReport(rows, out);
  printAudit(rows);
  for (const r of rows) g.check(r.violations.length === 0, `${r.name} ${r.viewport}${r.label ? ` ${r.label}` : ''}: ${r.violations.map((v) => v.rule).join(', ') || 'layout rules hold'}`);
});
