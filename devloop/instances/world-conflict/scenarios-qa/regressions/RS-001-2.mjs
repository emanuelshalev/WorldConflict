// RS-001-2 (CEO, 2026-11-21): "Not enough political credit ... I see a credit bar, very small, on
// the right; it is very unclear if we are referring to that. The element a warning refers to can be
// highlighted." Guards: the resource is named "Political capital" everywhere (never credit, CAP),
// the HUD and rail meters agree (QA repro #5: one filled what is left, the other what is spent),
// pressing an unaffordable order points at every capital meter with a callout naming the order and
// its cost, with no toast; and at 1024 the HUD shows all seven resources in words (QA1 S3-3).
// Since F-02-4 (D-58) staff picks spend nothing until approved: the guard approves them first so
// an order is out of reach (month 1 used to open with the staff's seals already spent).
import { openAllOrders, args, bodyText, run, showCatalogCard, startGame } from './_lib.mjs';

const { out, base } = args('RS-001-2');
const BANNED = [/political credit/i, /\bcredits?\b/i, /\bCAP\b/, /\bAPPR\b/, /\bSTAB\b/, /Leadership score/i];
const fullSeals = (p) =>
  p.$$eval('[data-point="capital"]', (els) =>
    els
      .filter((e) => e.getBoundingClientRect().width > 0 && e.querySelector('[data-seal]'))
      .map((e) => ({ cls: e.className, full: e.querySelectorAll('[data-seal="full"],[data-seal="new"]').length })),
  );

await run('RS-001-2', async (g, track) => {
  const s = track(await startGame({ variant: 'rs0012', device: 'laptop', out, base }));
  const p = s.page;
  // Iteration 4 (D-80): the HUD is the state band; month 2 shows every thing of the month
  await p.waitForTimeout(600);
  const hudText = await p.locator('[data-region="state"]').first().innerText();
  g.check(/Political capital/.test(hudText), 'the state band names "Political capital"');
  const text = await bodyText(p);
  const hits = BANNED.filter((re) => re.test(text)).map(String);
  g.check(hits.length === 0, `no other name for it on the desk (${hits.join(', ') || 'none'})`);

  // QA repro #5: the HUD and the rail drew different numbers of seals. There is one capital figure
  // now, the state band's "◆ n of 6"; no other capital meter may disagree with it
  const pcNow = () => p.locator('[data-region="state"] [data-point="capital"]').first().innerText().then((t) => Number(/◆ (-?\d+) of/.exec(t)?.[1] ?? NaN));
  const meters = await fullSeals(p);
  const pc0 = await pcNow();
  g.check(Number.isFinite(pc0) && meters.every((m) => m.full === pc0), `one capital figure (◆ ${pc0}); any seal meter agrees ${JSON.stringify(meters.map((m) => m.full))}`);

  // Staff picks are proposals that spend nothing until approved (F-02-4, D-58), so month 1 opens
  // with every seal free and no order out of reach. Spend the way a player does: approve the staff
  // picks, then a 2-seal order is out of reach and the meters must still agree.
  // The recommended orders are one thing of the month (D-72: Choose on each). Month 1's sequence has
  // no stack, so the staff propose no orders there (D-129): the player spends on the first move instead
  const staffOrders = await p.evaluate(() => (window.__wcStore?.getState().pendingActions ?? []).filter((a) => a.proposed).length);
  if (staffOrders) {
    await p.locator('[data-agenda-item="orders"]').first().click().catch(async () => {
      await p.locator('.see-all').first().click().catch(() => {});
      await p.locator('[data-agenda-item="orders"]').first().click().catch(() => {});
    });
    await p.waitForTimeout(600);
    for (let k = 0; k < 4; k++) {
      const approve = p.locator('[data-thing="orders"] .opt[aria-pressed="false"]').first();
      if (!(await approve.isVisible().catch(() => false))) break;
      await approve.click();
      await p.waitForTimeout(700);
    }
  } else {
    await p.locator('[data-step-key="move"]').first().click().catch(() => {});
    await p.waitForTimeout(600);
    const card = p.locator('article.thing[data-thing="move"] .opts button.opt.ans').first();
    g.check(await card.isVisible().catch(() => false), 'month 1: the first move offers an order to spend on');
    await card.click().catch(() => {});
    await p.waitForTimeout(900);
  }
  const spent = await fullSeals(p);
  const pc1 = await pcNow();
  g.check(pc1 < pc0 && spent.every((m) => m.full === pc1), `after choosing the recommended orders the capital figure shows the spend (◆ ${pc0} -> ◆ ${pc1})`);

  // Press an order the player cannot afford: every capital meter is pointed at, with a callout
  if (!(await openAllOrders(s))) throw new Error('no All orders');
  await p.locator('[data-order-catalog]').first().waitFor();
  await p.waitForTimeout(600);
  const card = p.locator('[data-order-catalog] [data-order-code="NO_CAPITAL"]').first();
  await showCatalogCard(p, '[data-order-code="NO_CAPITAL"]');
  // With one seal left (D-84: the staff hold fewer) every order that costs more needs a country:
  // choose one so a card the player cannot afford is on the list
  if ((await card.count()) === 0) {
    await p.locator('[data-order-catalog] button[aria-haspopup="dialog"]').first().click();
    await p.locator('[role="dialog"][aria-label="Choose a country"] [role="option"]').first().click();
    await p.waitForTimeout(600);
  }
  // One family at a time wider than a phone (DR-MS-1): the tab that holds it
  await showCatalogCard(p, '[data-order-code="NO_CAPITAL"]');
  g.check((await card.count()) === 1, 'an unaffordable order is on the list');
  const label = (await card.locator('.wc-card-title').first().innerText().catch(() => '')).trim();
  g.check(/Needs ◆ \d, you have ◆ \d\./.test(await card.innerText()), `its card says what it needs and what you have ("${label}")`);
  const before = await p.locator('[data-order-catalog] [data-order-state="queued"]').count();
  await card.locator('.wc-card-hit').dispatchEvent('click');
  const t0 = Date.now();
  const ms = await p
    .waitForFunction(
      () => {
        const els = [...document.querySelectorAll('[data-point="capital"]')].filter((e) => e.getBoundingClientRect().width > 0);
        return els.length > 0 && els.every((e) => e.classList.contains('is-pointed'));
      },
      null,
      { timeout: 1500 },
    )
    .then(() => Date.now() - t0, () => -1);
  g.check(ms >= 0, `every capital meter is pointed at (${ms} ms)`);
  const callout = (await p.locator('.wc-point-callout').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  g.check(callout.includes(label) && /◆ \d/.test(callout), `the callout names the order and its cost ("${callout}")`);
  await s.look('capital-pointed');
  g.check((await p.locator('[data-order-catalog] [data-order-state="queued"]').count()) === before, 'nothing was queued');
  g.check((await p.locator('.toast:visible').count()) === 0, 'no toast');

  // The figure explains itself in the same words (D-72 D3: a labelled button, no "?"). Iteration 5:
  // the figure is the button, and it opens the capital panel (what you have, and how to get more)
  const capBtn = p.locator('[data-region="state"]').getByRole('button', { name: /^Political capital left/ }).first();
  if ((await capBtn.getAttribute('aria-expanded')) !== 'true') await capBtn.click();
  await p.waitForTimeout(300);
  const note = await p.locator('#sb-capital').first().innerText().catch(() => '');
  g.check(/political capital/i.test(note) && /up to ◆ 6/.test(note), `the meter explains itself ("${note.replace(/\s+/g, ' ').slice(0, 70)}")`);
  await p.keyboard.press('Escape');

  // QA1 S3-3: at 1024 every indicator stays in full words: the state band shows political capital,
  // tension and score (design-layout section 5) and "Your country" opens the rest in one press
  await p.setViewportSize({ width: 1024, height: 768 });
  await p.waitForTimeout(1000);
  await p.locator('[data-region="state"]').getByRole('button', { name: /^Your country/ }).first().click();
  await p.waitForTimeout(300);
  const hud1024 = await p.locator('[data-region="state"]').first().innerText();
  const words = ['Approval', 'Stability', 'Legitimacy', 'Economy', 'Political capital', 'World tension', 'Score'];
  const missing = words.filter((w) => !hud1024.includes(w));
  g.check(missing.length === 0, `1024 state band shows all seven words, in the band or under Your country (missing: ${missing.join(', ') || 'none'})`);
  await s.look('hud-1024');
  g.check(!s.errors.length, `no page errors (${s.errors.slice(0, 2).join(' | ')})`);
});
