// F-05-186 and the key-by-screen matrix, the desk's own screens (with F-05-187.mjs for the month's
// layers): at 720x450 in Desk and Map mode and on the desk at 1440x900, on a saved Hormuz month 2 (a
// crisis, the move, a crisis), each key on each screen lands the step, the scroll and the focus where
// the strip and the cards would, and every key passes the common checks of _keys.mjs (the focus on a
// control in view; a new step at its top with the focus on its first answer).
//  - a step (the move): j and k one step each, Enter and a number pick and move the focus to Next, S
//    skips, B opens Background with the focus in it, Escape changes nothing, Tab moves to a control in view;
//  - Background open (the page scrolled to it on the short screen): j and k one step each, Escape and B
//    close it with the focus on its button, a number and S pick, Enter and Tab keep the focus in view;
//  - the review (reached by j from the last step): j does nothing (it shows no Next), k opens the last
//    step as the strip's Back does (it went back two steps: F-05-186), a number, S, B and Escape change
//    nothing, Tab moves in view, Enter presses the focused control, Ctrl+Enter executes with the focus
//    in the result card and nothing behind it reachable.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-186.mjs <outDir> <baseUrl> <apiUrl>
import { args, run } from './_lib.mjs';
import { LAYOUTS, always, look, openAt, press, where } from './_keys.mjs';

const { api, base } = args('F-05-186');

/** The strip's step n (from 0) with Background closed, the page at its top, the focus on its first answer. */
async function toStep(p, n) {
  await p.evaluate(() => {
    const b = document.querySelector('[data-region="item"] [data-background]');
    if (b?.getAttribute('aria-expanded') === 'true') b.click();
    if (window.__wcStore.getState().review) window.__wcStore.setState({ review: false });
  });
  await p.waitForTimeout(150);
  await p.locator('.mb-steps .mb-step:not(.mb-exec)').nth(n).click();
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    window.scrollTo(0, 0);
    document.querySelector('[data-region="item"] article.thing [data-region="answers"] .opt:not(:disabled)')?.focus();
  });
  await p.waitForTimeout(100);
  return look(p);
}

async function matrix(g, layout) {
  const L = `${layout.size} ${layout.mode}`;
  const { browser, page: p } = await openAt(api, base, layout, 1, `f05186${layout.mode}`);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  const key = async (screen, k, was, expect) => {
    const now = await press(p, k);
    const at = `${L} ${screen} ${k}`;
    always(g, at, was, now);
    if (expect) {
      const [ok, what] = expect(now, was);
      g.check(ok, `${at}: ${what} (${where(now)})`);
    }
    return now;
  };
  try {
    // a step: the move, the middle one of three
    let s = await toStep(p, 1);
    g.check(s.steps === 3 && s.step === 1 && s.onFirst, `${L}: the month has three steps and the move is open with the focus on its first answer (${where(s)})`);
    await key('a step', 'j', s, (n) => [n.step === 2 && !n.review, 'j goes one step on']);
    s = await toStep(p, 1);
    await key('a step', 'k', s, (n) => [n.step === 0, 'k goes one step back']);
    s = await toStep(p, 1);
    await key('a step', 'Escape', s, (n, w) => [n.step === w.step && n.focus === w.focus && !n.layer, 'Escape changes nothing']);
    s = await toStep(p, 1);
    await key('a step', 'Tab', s, (n, w) => [n.step === w.step && n.focus !== w.focus, 'Tab moves the focus on']);
    s = await toStep(p, 1);
    await key('a step', 'b', s, (n) => [n.bg && n.inBg && n.step === 1, 'B opens Background with the focus in it']);
    s = await toStep(p, 1);
    await key('a step', 'Enter', s, (n, w) => [n.step === w.step && n.onNext, 'Enter presses the focused card and the focus goes to Next']);
    s = await toStep(p, 1);
    await key('a step', '2', s, (n, w) => [n.step === w.step && n.onNext, 'a number picks and the focus goes to Next']);
    // Background open on the move (scrolled to it on the short screen)
    const bgOpen = async () => {
      await toStep(p, 1);
      return press(p, 'b');
    };
    s = await bgOpen();
    await key('Background', 'j', s, (n) => [n.step === 2, 'j goes one step on']);
    s = await bgOpen();
    await key('Background', 'k', s, (n) => [n.step === 0, 'k goes one step back']);
    s = await bgOpen();
    await key('Background', 'Escape', s, (n) => [!n.bg && n.onBgButton, 'Escape closes Background, the focus on its button']);
    s = await bgOpen();
    await key('Background', 'b', s, (n) => [!n.bg && n.onBgButton, 'B closes Background, the focus on its button']);
    s = await bgOpen();
    await key('Background', 'Tab', s, (n, w) => [n.step === w.step && n.focus !== w.focus, 'Tab moves the focus on']);
    s = await bgOpen();
    await key('Background', 'Enter', s, (n, w) => [n.step === w.step, 'Enter keeps the step']);
    s = await bgOpen();
    await key('Background', '1', s, (n, w) => [n.step === w.step && n.onNext, 'a number picks and the focus goes to Next']);
    s = await bgOpen();
    await key('Background', 's', s, (n, w) => [n.step === w.step && n.onNext && n.skipped === w.skipped + 1, 'S skips and the focus goes to Next']);
    // the review, by j from the last step
    const review = async () => {
      const w = await toStep(p, 2);
      const n = await press(p, 'j');
      return [w, n];
    };
    let [w0, r] = await review();
    always(g, `${L} the last step j`, w0, r);
    g.check(r.review && !r.layer, `${L} the last step j: j opens the review (${where(r)})`);
    await key('the review', 'j', r, (n) => [n.review && n.step === r.step, 'j does nothing (the review shows no Next)']);
    [w0, r] = await review();
    await key('the review', 'k', r, (n) => [!n.review && n.step === 2, 'k opens the last step, as the strip\'s Back does']);
    for (const k of ['1', 's', 'b', 'Escape']) {
      [w0, r] = await review();
      await key('the review', k, r, (n) => [n.review && n.turn === r.turn && n.picks === r.picks && n.skipped === r.skipped, `${k} changes nothing on the review`]);
    }
    [w0, r] = await review();
    await key('the review', 'Tab', r, (n) => [n.review && n.focus !== r.focus, 'Tab moves the focus on']);
    [w0, r] = await review();
    const e = await key('the review', 'Enter', r, null);
    if (!e.layer) {
      [w0, r] = await review();
      await key('the review', 'Control+Enter', r, (n) => [n.layer === 'result-overlay' && n.turn === r.turn + 1, 'Ctrl+Enter executes the month: the result card is up']);
    }
    g.check(errors.length === 0, `${L}: no page errors (${errors.slice(0, 2).join(' | ')})`);
  } finally {
    await browser.close();
  }
}

await run('F-05-186', async (g) => {
  for (const layout of LAYOUTS) {
    try {
      await matrix(g, layout);
    } catch (e) {
      g.check(false, `${layout.size} ${layout.mode}: threw ${e.message.split('\n')[0]}`);
    }
  }
});
