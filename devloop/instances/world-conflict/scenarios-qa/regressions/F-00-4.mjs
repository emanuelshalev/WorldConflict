// F-00-4 class (QA3R-6a, iteration 3 repro): overlapping and clipped labels. The old guard looked
// at month 1's option cards only; the repro found the sticky "Accept all recommended" box over the
// second recommendation, the Recommended panel over the rail header at 1024, a truncated goal line,
// and a STEP ACHIEVED stamp over a stat label on the phone. Guard: months 1 and 2 at 390, 1024,
// 1440 and 1920 wide: every visible button in the rail, the Recommended group and the option cards
// answers a tap at its centre (elementFromPoint is the button or inside it, after scrolling it into
// its scroller's view); no goal-line or HUD text is cut (scrollWidth > clientWidth); on the result
// card the stamp does not cover a fact label. Iteration 4 (D-80): the rail is the Plan, the HUD and
// the goal line are the state band and the month bar; "Accept all" is "Choose all" (D-73) and, below
// 1280 wide, the Plan's bar shows "Review n recommended" in its place; the Recommended list folds
// by the fit rule (a folded section shows its summary and Show) instead of scrolling.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-00-4.mjs <outDir> <baseUrl> <apiUrl>
import path from 'node:path';
import { args, run, startGame, toPhoneReview } from './_lib.mjs';

const { out, base } = args('F-00-4');
/** The Ukraine control seat (scenarios.yaml control: maya), 7 recommended in month 2. */
const MAYA = { flashpointId: 'ceasefire-or-collapse', countryId: 'UKR', title: 'Ceasefire or Collapse', seedCode: 'CO-UKR-MAYA1' };
const BUTTONS = '[data-region="plan"] button, [data-staff-picks] button, [data-region="item"] .thing .opt';
const CUT = '.state-band .sb-who, .state-band .sb-month, .state-band .sb-mission, .state-band .sb-s, .month-bar .mb-where b, .month-bar .mb-where span, .month-bar .mb-btn';

/** Buttons whose centre is covered by something else, after scrolling each into view. */
async function covered(p) {
  const n = await p.locator(BUTTONS).count();
  const bad = [];
  for (let i = 0; i < n; i++) {
    const b = p.locator(BUTTONS).nth(i);
    if (!(await b.isVisible().catch(() => false))) continue;
    await b.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'nearest' })).catch(() => {});
    await p.waitForTimeout(60);
    const r = await b.evaluate((e) => {
      const box = e.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) return null;
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
      const hit = document.elementFromPoint(x, y);
      const ok = !!hit && (hit === e || e.contains(hit));
      return ok ? null : { name: (e.getAttribute('aria-label') ?? e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40), by: hit ? `${hit.tagName.toLowerCase()}.${String(hit.className).split(' ')[0]}` : 'nothing' };
    });
    if (r) bad.push(`${r.name} (under ${r.by})`);
  }
  return bad;
}

const cut = (p) =>
  p.$$eval(CUT, (els) =>
    els
      .filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none')
      .filter((e) => e.scrollWidth > e.clientWidth + 1)
      .map((e) => (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40)),
  );

await run('F-00-4', async (g, track) => {
  for (const device of ['phone', 'tablet', 'laptop', 'desktop']) {
    const s = track(await startGame({ variant: `f004-${device}`, device, out: path.join(out, device), base }));
    const p = s.page;
    const w = p.viewportSize().width;
    for (const month of [1, 2]) {
      await p.waitForTimeout(800);
      const show = p.getByRole('button', { name: /Show the whole desk/i }).first();
      if (await show.isVisible().catch(() => false)) {
        await show.click();
        await p.waitForTimeout(700);
      }
      const bad = await covered(p);
      g.check(!bad.length, `${w} month ${month}: every Plan, Recommended and answer button answers a tap at its centre (${bad.slice(0, 3).join('; ') || 'all clear'})`);
      // Execute and Accept all stay fully on screen whatever the list needs
      for (const name of [/Execute month/i, /^Choose all recommended|^Review \d+ recommended/i]) {
        const b = p.getByRole('button', { name }).first();
        if (!(await b.count())) continue;
        const r = await b.evaluate((e) => {
          const x = e.getBoundingClientRect();
          return { ok: x.top >= 0 && x.bottom <= innerHeight + 1 && x.width > 0, top: Math.round(x.top), bottom: Math.round(x.bottom) };
        });
        g.check(r.ok, `${w} month ${month}: ${name.source.slice(0, 20)} is fully on screen (${r.top} to ${r.bottom})`);
      }
      const cuts = await cut(p);
      // The top bar fits the window: nothing in it runs past the right edge (the menu stays reachable)
      const over = await p.evaluate(() =>
        [...document.querySelectorAll('.game-top .state-band > *, .game-top .sb-menu > *, .game-top .month-bar > *')]
          .filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).display !== 'none')
          .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
          .map((e) => (e.getAttribute('aria-label') ?? e.className ?? '').toString().slice(0, 30)),
      );
      g.check(!over.length, `${w} month ${month}: the top bar fits the window (${over.slice(0, 3).join('; ') || 'all inside'})`);
      await s.look(`${w}-month${month}`);
      g.check(!cuts.length, `${w} month ${month}: no state band or month bar text is cut (${cuts.slice(0, 3).join('; ') || 'none'})`);
      if (month === 2) break;
      await toPhoneReview(p);
      if (!(await s.click(/Execute month/i, { timeout: 10000 }))) throw new Error('Execute month not clickable');
      const next = p.getByRole('button', { name: /^Next month/i }).first();
      await next.waitFor({ timeout: 30000 });
      await p.waitForTimeout(1500);
      // The result card: a stamp never covers a fact label
      const hits = await p.evaluate(() => {
        const stamps = [...document.querySelectorAll('.result-card .wc-stamp')].filter((e) => e.getBoundingClientRect().width > 0);
        const labels = [...document.querySelectorAll('.result-card .rc-big-word, .result-card .rc-big-num, .result-card .rc-big-label, .result-card .rc-date')].filter((e) => e.getBoundingClientRect().width > 0);
        const over = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
        const out = [];
        for (const s of stamps) for (const l of labels) if (over(s.getBoundingClientRect(), l.getBoundingClientRect())) out.push(`${(s.textContent ?? '').trim().slice(0, 20)} over ${(l.textContent ?? '').trim().slice(0, 20)}`);
        return out;
      });
      await s.look(`${w}-result`);
      g.check(!hits.length, `${w}: the result card stamp covers no fact label (${hits.slice(0, 2).join('; ') || 'none'})`);
      for (let i = 0; i < 3 && (await next.isVisible().catch(() => false)); i++) {
        await next.click().catch(() => {});
        await p.waitForTimeout(1500);
      }
    }
    g.check(!s.errors.length, `${w}: no page errors (${s.errors.slice(0, 2).join(' | ')})`);
  }

  // Short and mid-width screens with a full Recommended list (design review of stability-iter4,
  // D-81): CO-UKR-MAYA1 month 2 has 7 recommended. At each size, months 1 and 2: Execute and Choose
  // all (or, below 1280, Review n recommended) are fully on screen and answer a tap, one whole
  // recommendation (or its folded section's summary with Show) is in view, and every top-bar
  // control is on screen.
  for (const size of ['1366x768', '1366x820', '1024x768', '1440x900', '1599x900']) {
    const s = track(await startGame({ variant: `f004-${size}`, device: size, out: path.join(out, size), base, seat: MAYA }));
    const p = s.page;
    for (const month of [1, 2]) {
      await p.waitForTimeout(800);
      const accept = p.getByRole('button', { name: /^Choose all recommended \(\d+\)|^Review \d+ recommended/ }).first();
      await accept.waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(400);
      const at = `${size} month ${month}`;
      // Month 1's sequence has no stack (D-129): nothing to choose all of, so no counted Choose all there
      const stackless = month === 1;
      if (stackless) g.check(!(await p.getByRole('button', { name: /^Choose all recommended \([1-9]/ }).first().isVisible().catch(() => false)), `${at}: month 1 has no stack, so no counted Choose all (D-129)`);
      const controls = [['Execute month', p.getByRole('button', { name: /Execute month/i }).first()]];
      if (!stackless) controls.push(['Choose all recommended or Review n recommended', accept]);
      for (const [label, loc] of controls) {
        const r = await loc
          .evaluate((e) => {
            const x = e.getBoundingClientRect();
            const hit = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
            return { on: x.width > 0 && x.top >= 0 && x.left >= 0 && x.bottom <= innerHeight + 1 && x.right <= innerWidth + 1, tap: !!hit && (hit === e || e.contains(hit)), top: Math.round(x.top), bottom: Math.round(x.bottom) };
          })
          .catch(() => ({ on: false, tap: false, top: -1, bottom: -1 }));
        g.check(r.on && r.tap, `${at}: ${label} is fully on screen and answers a tap (${r.top} to ${r.bottom})`);
      }
      const whole = await p.evaluate(() => {
        const plan = document.querySelector('[data-region="plan"]');
        if (!plan) return { ok: false, why: 'no plan' };
        // Below 1280 the Plan is the bar: its "Review n recommended" stands for the list (L-11)
        if (plan.getAttribute('data-form') === 'bar') return { ok: !!plan.querySelector('.pbar-review'), why: 'bar form with Review' };
        const inView = (e) => { const b = e.getBoundingClientRect(); const box = e.closest('.plan-list')?.getBoundingClientRect(); return b.width > 0 && b.top >= 0 && b.bottom <= innerHeight && (!box || b.bottom <= box.bottom + 1); };
        const item = plan.querySelector('[data-staff-picks] .sp-item');
        if (item) return { ok: inView(item), why: `first recommendation ${Math.round(item.getBoundingClientRect().top)}-${Math.round(item.getBoundingClientRect().bottom)}` };
        const sum = plan.querySelector('[data-staff-picks] .psec-sum');
        const tog = plan.querySelector('[data-staff-picks] .psec-tog');
        return { ok: !!sum && !!tog && inView(sum) && inView(tog), why: 'folded: summary and Show' };
      });
      if (!stackless) g.check(whole.ok, `${at}: one whole recommendation is in view (${whole.why})`);
      const off = await p.evaluate(() =>
        [...document.querySelectorAll('.game-top button, .game-top [role=tab]')]
          .filter((e) => { const x = e.getBoundingClientRect(); return x.width > 0 && getComputedStyle(e).visibility !== 'hidden'; })
          .filter((e) => { const x = e.getBoundingClientRect(); return x.right > innerWidth + 1 || x.left < -1; })
          .map((e) => (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 24)),
      );
      g.check(!off.length, `${at}: every top-bar control is on screen (${off.join('; ') || 'all'})`);
      await s.look(`${size}-month${month}`);
      // Folded controls stay one tap away: Menu opens a panel with every secondary control
      if (month === 2) {
        await p.locator('.game-top').getByRole('button', { name: /^Menu/ }).first().click();
        await p.waitForTimeout(400);
        const panel = await p.evaluate(() => {
          const words = ['Cabinet', 'World', 'Chronicle', 'Settings', 'Mission'];
          const visible = (e) => { const x = e.getBoundingClientRect(); return x.width > 0 && x.right <= innerWidth + 1 && x.bottom <= innerHeight + 1; };
          const inBar = [...document.querySelectorAll('.game-top .state-band button')].filter(visible).map((e) => (e.textContent ?? '').trim());
          const inPanel = [...document.querySelectorAll('.game-top .sb-menu-pop button')].filter(visible).map((e) => (e.textContent ?? '').trim());
          return words.filter((w) => !inBar.some((t) => t.startsWith(w)) && !inPanel.some((t) => t.endsWith(w)));
        });
        g.check(!panel.length, `${at}: every secondary control is in the bar or in the Menu panel (${panel.join(', ') || 'all reachable'})`);
        await p.locator('.game-top').getByRole('button', { name: /^Menu/ }).first().click().catch(() => {});
        await p.waitForTimeout(300);
      }
      if (month === 2) break;
      if (!(await s.click(/Execute month/i, { timeout: 10000 }))) throw new Error(`${size}: Execute month not clickable`);
      const next = p.getByRole('button', { name: /^Next month/i }).first();
      await next.waitFor({ timeout: 30000 });
      await p.waitForTimeout(1200);
      for (let i = 0; i < 3 && (await next.isVisible().catch(() => false)); i++) {
        await next.click().catch(() => {});
        await p.waitForTimeout(1500);
      }
    }
    await s.close().catch(() => {});
  }
});
