// F-05-146 (iteration 5 Verify; the agreed layout's rule A-6, nothing advances by itself): a pick
// only selects. Choosing an answer stamps it and moves the focus to Next; the scene changes only on
// Next, so the keyboard's rhythm, pick then Enter, goes exactly one step and never skips one. A pick
// on the last step stays there (no jump back to the first open step, no review by itself), and Next
// from it is Check and execute. The month keeps its press budget: one press per scene and Execute
// for a month left on its defaults (four), and one press more for each decision.
// Seat: Hormuz Convoy as the United States, seed 4242 (_lib SEAT), month 2 (lead, move, more), on
// the desk (1440x900, keyboard), the short screen (720x450, keyboard) and the phone (390x844).
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-146.mjs <outDir> <baseUrl> <apiUrl>
import path from 'node:path';
import { apiSave, args, openSaved, run } from './_lib.mjs';

const { out, base, api } = args('F-05-146');
const SIZES = [
  ['desk 1440x900', '1440x900'],
  ['short 720x450', '720x450'],
  ['phone 390x844', '390x844'],
];

/** Where the month is: the scene's title (or the review), and whether the focus is on a Next. */
const where = (page) =>
  page.evaluate(() => {
    const review = !!document.querySelector('[data-review]');
    const a = document.activeElement;
    return {
      scene: review ? 'review' : (document.querySelector('article.thing')?.getAttribute('aria-label') ?? ''),
      onNext: !!a?.matches?.('[data-next], .mb-next, .ph-next'),
      focus: ((a && (a.getAttribute('aria-label') || a.textContent)) || '').replace(/\s+/g, ' ').trim().slice(0, 50),
    };
  });

/** The month's Next on this size: the key j on a keyboard, the bar's Next on the phone. */
async function next(page, phone) {
  if (phone) await page.locator('.ph-bottom .ph-next').first().click();
  else await page.keyboard.press('j');
  await page.waitForTimeout(450);
}

/** A pick on the scene: the key 1 on a keyboard (the first answer), the first answer card on the phone. */
async function pick(page, phone) {
  const card = page.locator('article.thing [data-region="answers"] .opt:not(.skipopt):not(:disabled), article.thing .opts .opt:not(.skipopt):not(:disabled)').first();
  const kind = await page.locator('article.thing').first().getAttribute('data-thing');
  if (phone || !/^(crisis|meeting)$/.test(kind ?? '')) await card.click();
  else await page.keyboard.press('1');
  await page.waitForTimeout(600);
}

/** Execute is pressable on the review (the month's last press). */
const canExecute = (page) => page.getByRole('button', { name: /Execute month/i }).first().isEnabled().catch(() => false);

/** A fresh browser on a new month 2 save; run() closes it on a throw. */
async function open(size, tag) {
  const sv = await apiSave(api, 1, undefined, `f05146-${tag}`);
  const o = await openSaved(base, size, sv);
  return { ...o, out: path.join(out, size), close: () => o.browser.close() };
}

await run('F-05-146', async (g, track) => {
  const counts = [];
  for (const [name, size] of SIZES) {
    const phone = size.startsWith('390');
    // 1. The month left on its defaults: Next through the steps, then Execute
    let s = track(await open(size, `${size}-defaults`));
    const scenes = [(await where(s.page)).scene];
    let presses = 0;
    for (let i = 0; i < 6 && scenes.at(-1) !== 'review'; i++) {
      await next(s.page, phone);
      presses++;
      scenes.push((await where(s.page)).scene);
    }
    g.check(scenes.at(-1) === 'review' && (await canExecute(s.page)), `${name}: Next walks the steps to the review (${scenes.join(' > ')})`);
    const steps = scenes.slice(0, -1);
    const defaults = presses + 1;
    g.check(defaults <= 4, `${name}: a month left on its defaults takes ${defaults} presses (${presses} Next and Execute), within four`);
    await s.browser.close();

    // 2. One decision on the first step: the pick stays, the focus is on Next, Enter goes one step
    s = track(await open(size, `${size}-one`));
    await pick(s.page, phone);
    let w = await where(s.page);
    g.check(w.scene === steps[0], `${name}: a pick stays on its scene ("${steps[0]}" -> "${w.scene}")`);
    g.check(w.onNext, `${name}: after the pick the focus is on Next ("${w.focus}")`);
    let one = 1;
    await s.page.keyboard.press('Enter');
    await s.page.waitForTimeout(450);
    one++;
    w = await where(s.page);
    g.check(w.scene === (steps[1] ?? 'review'), `${name}: pick then Enter goes one step, never skips one ("${steps[0]}" -> "${w.scene}", expected "${steps[1] ?? 'review'}")`);
    for (let i = 0; i < 6 && w.scene !== 'review'; i++) {
      await next(s.page, phone);
      one++;
      w = await where(s.page);
    }
    one++; // Execute
    g.check(w.scene === 'review' && one === defaults + 1, `${name}: a month with one decision takes ${one} presses, the defaults' ${defaults} and the pick`);
    await s.browser.close();

    // 3. A pick on the last step stays there; Next from it is Check and execute
    s = track(await open(size, `${size}-last`));
    for (let i = 0; i < steps.length - 1; i++) await next(s.page, phone);
    w = await where(s.page);
    g.check(w.scene === steps.at(-1), `${name}: Next reaches the last step ("${w.scene}")`);
    await pick(s.page, phone);
    w = await where(s.page);
    g.check(w.scene === steps.at(-1), `${name}: a pick on the last step stays there, no jump back and no review by itself ("${w.scene}")`);
    await next(s.page, phone);
    g.check((await where(s.page)).scene === 'review', `${name}: Next from the last step is Check and execute`);
    g.check(s.errors.length === 0, `${name}: no page errors (${s.errors.slice(0, 2).join(' | ')})`);
    await s.browser.close();
    counts.push(`${name}: defaults ${defaults}, one decision ${one}`);
  }
  console.log(`presses: ${counts.join('; ')}`);
});
