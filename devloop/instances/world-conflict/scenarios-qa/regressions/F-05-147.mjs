// F-05-147 and the rest of Verify's and QA's return in iteration 5 (the short screen, 720x450, and the
// same elements at 1024x768 and 390x844), on saved Hormuz games (the United States, seed 4242):
//  - after the first pick of a three-step month the strip holds its one row and its Next, where the
//    focus goes, is whole in view (a done step's mark pushed Next off the right edge at 720x450);
//  - Background opened at 720x450 comes into view with the focus in it (it opened below the screen,
//    "How much?" inside it); the political capital panel opens whole in view (its foot ran below);
//  - the review has an Execute whole in the first view and, on arriving, the focus on the first thing
//    to act on (the first open call, else Execute), never the state band (Execute was 1,000 px down);
//  - on the month 1 result, from a page scrolled down, nothing of the desk paints over the state band
//    or the result card (the scene's answer cards painted over the band at 720x450);
//  - the next month, reached each of the three ways (Next month, through the paper, Escape; at 1024x768
//    and 390x844 by Next month) after a month played to Execute from the foot of the review, opens at
//    its top with the focus on its first answer in view (the page stayed 252 px down at 720x450, the
//    focus on a hidden answer);
//  - every recommended answer card shows its Recommended line, on the desk and in Map mode, at every
//    width from 720x450 to 3840x2160, and on the phone (Map mode hid it at 1024 to 1599 wide).
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-147.mjs <outDir> <baseUrl> <apiUrl>
//   F05147_ONLY=walk|month|rec runs one part while iterating; the registry runs all.
import { apiSave, args, openSaved, run, toPhoneReview, WHOLE_JS } from './_lib.mjs';

const { api, base } = args('F-05-147');
const only = (part) => !process.env.F05147_ONLY || process.env.F05147_ONLY === part;

/** The short screen's walk, by size: the strip after a pick, Background, the review, the result. */
const SHORT_WALK = [
  { device: 'desktop', size: '720x450' },
  { device: 'tablet', size: '1024x768' },
  { device: 'phone', size: '390x844' },
];

/** Runs in the page: what is wrong with this element (outside the view, clipped, covered), or ''. */
const whole = (page, sel) => page.evaluate(([js, q]) => {
  const el = [...document.querySelectorAll(q)].find((e) => e.offsetParent !== null);
  return el ? new Function(`return ${js}`)()(el) : 'not found';
}, [WHOLE_JS, sel]);

/** The focused control, as a short label, and where it is. */
const focused = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return { label: '(the page)', band: false, open: false, exec: false };
  return {
    label: `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 40)}"`,
    band: !!a.closest('[data-region="state"]'),
    open: !!a.closest('.review-page [data-open-calls]'),
    exec: a.matches('.execute-btn'),
    calls: !!document.querySelector('.review-page [data-open-calls] button'),
  };
});

async function shortWalk(g, { device, size }) {
  const phone = device === 'phone';
  const low = size === '720x450';
  // Month 2 of the Flashpoint: three steps (a crisis, the move, a call)
  const sv = await apiSave(api, 1, undefined, 'rs008short');
  // The short screen is reached by a resize from 1366x768, as a player makes the window small (the
  // visual picture of month 4's call at 720x450 caught the strip keeping a passing tightness that way)
  let { browser, page: p } = await openSaved(base, low ? '1366x768' : size, sv);
  try {
    if (low) {
      await p.setViewportSize({ width: 720, height: 450 });
      await p.waitForTimeout(900);
    }
    if (!phone) {
      // The strip: a pick (by the keyboard, as the focus then moves to Next) keeps the one row and Next whole
      const pick = p.locator('[data-region="answers"] .opt:not(.skipopt):not(:disabled)').first();
      await pick.focus();
      await p.keyboard.press('Enter');
      await p.waitForTimeout(900);
      const strip = await p.evaluate(() => {
        const bar = document.querySelector('.month-bar');
        // the names drawn (a name said only to a screen reader is clipped to 1 px)
        const drawn = [...(bar?.querySelectorAll('.mb-step .mb-step-t') ?? [])].filter((e) => e.getBoundingClientRect().width > 2).length;
        const exec = bar?.querySelector('[data-step="execute"] .mb-step-t')?.getBoundingClientRect().width ?? 0;
        return { over: bar ? bar.scrollWidth - bar.clientWidth : 0, sx: Math.round(window.scrollX), drawn, names: bar?.querySelectorAll('.mb-step .mb-step-t').length ?? 0, exec: Math.round(exec) };
      });
      g.check(strip.exec > 2 && strip.drawn === strip.names, `short walk ${size}: the three-step strip keeps every step's name and Execute's words (${strip.drawn} of ${strip.names} names drawn, Execute ${strip.exec} px)`);
      const next = await whole(p, '.mb-next');
      const f = await focused(p);
      g.check(strip.over <= 1 && strip.sx === 0, `short walk ${size}: after the first pick the strip holds its row (${strip.over} px over, the page ${strip.sx} px sideways)`);
      g.check(!next, `short walk ${size}: after the first pick the strip's Next is whole in view (${next || 'whole'}; the focus on ${f.label})`);
    }
    if (low) {
      // Background at the short screen: in view, with the focus, when the player opens it
      await p.evaluate(() => window.scrollTo(0, 0));
      const bg = p.getByRole('button', { name: /^Background\b/ }).first();
      await bg.click();
      await p.waitForTimeout(500);
      const r = await p.evaluate(() => {
        const sec = document.querySelector('.desk-panel .sc-bg');
        const para = sec?.querySelector('p');
        const band = document.querySelector('[data-region="state"]')?.getBoundingClientRect().bottom ?? 0;
        const q = para?.getBoundingClientRect();
        return { inView: !!q && q.top >= band - 1 && q.top < innerHeight - 20, top: q ? Math.round(q.top) : null, focus: !!sec && sec.contains(document.activeElement) };
      });
      g.check(r.inView && r.focus, `short walk ${size}: Background opens in view (its first paragraph at ${r.top} of 450) with the focus in it (${r.focus})`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
      if ((await bg.getAttribute('aria-expanded').catch(() => null)) === 'true') await bg.click().catch(() => {});
      await p.waitForTimeout(300);
      // The sweep of opened panels: the political capital panel hangs from the pinned band, so it
      // must end above the screen's foot, its Close in view (it ran 26 px below at 720x450)
      await p.locator('.state-band .sb-cap').first().click();
      await p.waitForTimeout(400);
      const cap = await whole(p, '.sb-cap-panel');
      const capBox = await p.evaluate(() => {
        const q = document.querySelector('.sb-cap-panel')?.getBoundingClientRect();
        return q ? `${Math.round(q.top)}..${Math.round(q.bottom)}` : 'none';
      });
      g.check(!cap, `short walk ${size}: the political capital panel opens whole in view (${capBox} of 450${cap ? `: ${cap}` : ''})`);
      await p.keyboard.press('Escape');
      await p.waitForTimeout(300);
      if (await p.locator('.sb-cap-panel').first().isVisible().catch(() => false)) await p.locator('.state-band .sb-cap').first().click().catch(() => {});
      await p.waitForTimeout(300);
    }
    // The review: an Execute whole in the first view, the focus on the first thing to act on
    await p.evaluate(() => window.scrollTo(0, 0));
    if (phone) await toPhoneReview(p);
    else await p.locator('[data-step="execute"]').first().click();
    await p.waitForTimeout(900);
    const f = await focused(p);
    const ex = await whole(p, phone ? '.ph-bottom .execute-btn, .execute-btn' : '.execute-btn');
    g.check(!ex, `short walk ${size}: the review has Execute whole in the first view (${ex || 'whole'})`);
    g.check(!f.band && (f.calls ? f.open : f.exec), `short walk ${size}: arriving at the review the focus is on ${f.calls ? 'the first open call' : 'Execute'} (${f.label})`);
  } finally {
    await browser.close();
  }
  // The month 1 result, from a page scrolled down (a player who scrolled to Execute): nothing of the
  // desk over the state band or the result card
  const sv1 = await apiSave(api, 0, undefined, 'rs008short');
  ({ browser, page: p } = await openSaved(base, size, sv1));
  try {
    if (phone) await toPhoneReview(p);
    else await p.locator('[data-step="execute"]').first().click();
    await p.waitForTimeout(600);
    await p.evaluate(() => window.scrollTo(0, 300));
    await p.waitForTimeout(200);
    await p.getByRole('button', { name: /Execute month/i }).first().click({ timeout: 8000 });
    await p.locator('.result-card').first().waitFor({ state: 'visible', timeout: 30000 });
    await p.waitForTimeout(1500);
    const over = await p.evaluate(() => {
      const hits = [];
      for (let y = 2; y < innerHeight; y += 16) for (let x = 6; x < innerWidth; x += 40) {
        const at = document.elementFromPoint(x, y);
        if (at?.closest('.desk-screen, .phone-month, .map-month') && !at.closest('[aria-modal="true"], .result-overlay')) hits.push(`${x},${y} ${at.className?.toString().split(' ')[0] ?? at.tagName}`);
      }
      return hits;
    });
    g.check(over.length === 0, `short walk ${size}: on the month 1 result nothing of the desk paints over the band or the card (${over.length} points${over.length ? `: ${over.slice(0, 3).join('; ')}` : ''})`);
  } finally {
    await browser.close();
  }
}

/** The first answer of the month's scene, the focus, and whether both are in view under the band. */
const monthTop = (page) => page.evaluate(() => {
  const band = document.querySelector('[data-region="state"]')?.getBoundingClientRect();
  const top = band && band.bottom < innerHeight / 2 ? band.bottom : 0;
  const first = [...document.querySelectorAll('[data-region="answers"] .opt:not(:disabled)')].find((e) => e.offsetParent !== null);
  const r = first?.getBoundingClientRect();
  const a = document.activeElement;
  const scroller = document.querySelector('.game');
  return {
    sy: Math.round(window.scrollY + (scroller && scroller.scrollHeight > scroller.clientHeight ? scroller.scrollTop : 0)),
    firstTop: r ? Math.round(r.top) : null,
    inView: !!r && r.top >= top - 1 && r.bottom <= innerHeight + 1,
    onFirst: !!first && a === first,
    focus: a && a !== document.body ? `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 40)}"` : '(the page)',
  };
});

/**
 * A month played to Execute from the foot of the review (where a player who read it is), then the
 * next month by one of the three ways: the result card's Next month, the paper's, or Escape.
 */
async function nextMonth(g, { device, size }, way) {
  const phone = device === 'phone';
  const sv = await apiSave(api, 0, undefined, 'f05147month');
  const { browser, page: p } = await openSaved(base, size, sv);
  try {
    if (phone) await toPhoneReview(p);
    else await p.locator('[data-step="execute"]').first().click();
    await p.waitForTimeout(700);
    await p.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
      const s = document.querySelector('.game');
      if (s) s.scrollTop = s.scrollHeight;
    });
    await p.waitForTimeout(250);
    await p.getByRole('button', { name: /Execute month/i }).first().click({ timeout: 8000 });
    const card = p.locator('.result-card').first();
    await card.waitFor({ state: 'visible', timeout: 30000 });
    await p.waitForTimeout(1200);
    if (way === 'Next month') await card.getByRole('button', { name: /^Next month/ }).first().click();
    else if (way === 'the paper') {
      await card.getByRole('button', { name: /Read the paper/ }).first().click();
      await p.locator('.paper-overlay').first().waitFor({ state: 'visible', timeout: 10000 });
      await p.waitForTimeout(600);
      await p.locator('.paper-overlay .paper-next').first().click();
    } else await p.keyboard.press('Escape');
    await p.waitForFunction(() => !document.querySelector('[aria-modal="true"]'), null, { timeout: 15000 });
    await p.waitForTimeout(1200);
    const m = await monthTop(p);
    g.check(m.sy === 0 && m.inView && m.onFirst, `new month ${size} by ${way}: opens at its top (${m.sy} px down) with the focus on the first answer in view (its top at ${m.firstTop}; the focus on ${m.focus})`);
  } finally {
    await browser.close();
  }
}

/**
 * Every shown answer card with a recommendation shows its Recommended line (its short line where the
 * card folds): drawn, with a size, not hidden by a rule of the surface (Map mode hid it). Whether the
 * cards are in the first view is the audit's and RS-008's at their sizes.
 */
const recs = (page) => page.evaluate(() => {
  const all = [...document.querySelectorAll('[data-region="answers"] [data-rec]')].filter((e) => e.closest('.opt')?.offsetParent !== null);
  const shown = all.filter((e) => {
    const q = e.getBoundingClientRect();
    return q.width > 0 && q.height > 0 && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  });
  return { n: all.length, shown: shown.length };
});

const REC_WIDE = ['720x450', '1024x768', '1280x800', '1366x768', '1440x900', '1600x900', '1920x1080', '2560x1440', '3840x2160'];

/** The month 2 scenes (a crisis, the move, a call) on the desk and in Map mode, at each width; the phone apart. */
async function recSweep(g, phone) {
  const sizes = phone ? ['390x844'] : REC_WIDE;
  const sv = await apiSave(api, 1, undefined, 'f05147rec');
  const { browser, page: p } = await openSaved(base, sizes[0], sv);
  const seen = new Map();
  try {
    for (let scene = 0; scene < 3; scene++) {
      for (const mode of ['desk', 'map']) {
        await p.evaluate((m) => window.__wcStore.setState({ deskMode: m }), mode);
        for (const size of sizes) {
          const [width, height] = size.split('x').map(Number);
          await p.setViewportSize({ width, height });
          await p.waitForTimeout(500);
          await p.evaluate(() => {
            window.scrollTo(0, 0);
            document.querySelector('.game')?.scrollTo({ top: 0 });
          });
          await p.waitForTimeout(200);
          const r = await recs(p);
          const k = `${mode === 'map' ? 'Map mode' : 'the desk'} ${size}`;
          const o = seen.get(k) ?? { n: 0, shown: 0 };
          seen.set(k, { n: o.n + r.n, shown: o.shown + r.shown });
        }
      }
      // the next scene, from the desk at the first size
      await p.evaluate(() => window.__wcStore.setState({ deskMode: 'desk' }));
      const [width, height] = sizes[0].split('x').map(Number);
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(400);
      const next = phone ? p.locator('.ph-bottom .ph-next').first() : p.locator('.mb-next').first();
      if (await next.isVisible().catch(() => false)) await next.click();
      else await p.keyboard.press('j');
      await p.waitForTimeout(700);
    }
  } finally {
    await browser.close();
  }
  for (const [k, r] of seen) g.check(r.n > 0 && r.shown === r.n, `Recommended on ${k}: shown on every recommended card of the month's three scenes (${r.shown} of ${r.n})`);
}

await run('F-05-147', async (g) => {
  // A part that throws fails its own check and the others still run
  const safe = async (what, fn) => {
    try {
      await fn();
    } catch (e) {
      g.check(false, `${what}: threw: ${e.message.split('\n')[0]}`);
    }
  };
  if (only('walk')) for (const w of SHORT_WALK) await safe(`short walk ${w.size}`, () => shortWalk(g, w));
  // The three ways at 720x450, where the page flows; Next month at the other two (the sweep played all nine)
  if (only('month')) for (const w of SHORT_WALK) for (const way of w.size === '720x450' ? ['Next month', 'the paper', 'Escape'] : ['Next month']) await safe(`new month ${w.size} by ${way}`, () => nextMonth(g, w, way));
  if (only('rec')) {
    await safe('Recommended, desk and Map mode', () => recSweep(g, false));
    await safe('Recommended, the phone', () => recSweep(g, true));
  }
});
