// F-05-172 (the ruling on Map mode's short-screen card, its short line part): a Recommended line
// backed by two ministers says "Recommended: 2 ministers" wherever the short line prints, never a bare
// "Recommended" (Map mode's tightest fit said only that) and never both names cut into the short
// line; a line backed by one minister keeps the name ("Recommended: Chief of Staff"); the long line
// names them all. The names stay in the card's accessible name and in the line's tooltip.
// On a saved Hormuz game (the United States, seed 4242) at month 4, whose crisis has an answer backed
// by two ministers, on the desk and in Map mode at every width from 720x450 to 3840x2160, and on the
// phone (390x844, both modes). The short line must be met at 720x450 and on the phone in both modes
// and in Map mode at 1024x768 (where it prints); the card layout itself is RS-008-1's.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-172.mjs <outDir> <baseUrl> <apiUrl>
import { apiSave, args, openSaved, run } from './_lib.mjs';

const { api, base } = args('F-05-172');

const WIDE = ['720x450', '1024x768', '1280x800', '1366x768', '1440x900', '1600x900', '1920x1080', '2560x1440', '3840x2160'];
/** Where the short line prints today, so the sweep must meet it there */
const MUST_SHORT = ['the desk 720x450', 'Map mode 720x450', 'Map mode 1024x768', 'the desk 390x844', 'Map mode 390x844'];

/** Runs in the page: each shown Recommended line as drawn (the colon drawn by CSS, what is hidden or sized 0 left out), its words and names. */
const lines = (page) => page.evaluate(() => {
  const drawn = (el) => {
    let t = '';
    const walk = (n) => {
      if (n.nodeType === 3) {
        if (parseFloat(getComputedStyle(n.parentElement).fontSize) > 0) t += n.textContent;
        return;
      }
      if (n.nodeType !== 1) return;
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const pe = (which) => {
        const c = getComputedStyle(n, which).content;
        return c && c !== 'none' && c !== 'normal' && parseFloat(cs.fontSize) > 0 ? c.replace(/^"|"$/g, '') : '';
      };
      t += pe('::before');
      for (const c of n.childNodes) walk(c);
      t += pe('::after');
    };
    walk(el);
    return t.replace(/\s+/g, ' ').trim();
  };
  return [...document.querySelectorAll('[data-region="answers"] .opt [data-rec]')]
    .filter((e) => e.closest('.opt')?.offsetParent !== null && e.getBoundingClientRect().width > 0)
    .map((e) => {
      const words = (e.querySelector('.rec-lead') ? [...e.childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains('rec-count'))).map((n) => n.textContent).join('') : e.textContent).replace(/\s+/g, ' ').trim();
      const m = /^Recommended by (?:your )?(.+?)(?::.*)?$/.exec(words);
      return {
        drawn: drawn(e),
        words,
        names: m ? m[1].split(' and your ') : [],
        short: !!e.querySelector('.rec-by') && getComputedStyle(e.querySelector('.rec-by')).display === 'none',
        aria: e.closest('.opt')?.getAttribute('aria-label') ?? '',
        title: e.getAttribute('title') ?? '',
      };
    });
});

async function sweep(g, phone) {
  const sizes = phone ? ['390x844'] : WIDE;
  const sv = await apiSave(api, 3, undefined, 'f05172');
  const { browser, page: p } = await openSaved(base, sizes[0], sv);
  const met = new Set();
  let twos = 0;
  try {
    for (const mode of ['desk', 'map']) {
      await p.evaluate((m) => window.__wcStore.setState({ deskMode: m }), mode);
      for (const size of sizes) {
        const [width, height] = size.split('x').map(Number);
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(600);
        const k = `${mode === 'map' ? 'Map mode' : 'the desk'} ${size}`;
        const all = await lines(p);
        for (const l of all) {
          if (l.names.length < 2) {
            if (l.short && l.names.length === 1) g.check(l.drawn === `Recommended: ${l.names[0]}`, `${k}: a line backed by one minister keeps the name on the short line ("${l.drawn}")`);
            continue;
          }
          twos++;
          const n = l.names.length;
          if (l.short) {
            met.add(k);
            g.check(l.drawn === `Recommended: ${n} ministers`, `${k}: a line backed by ${n} ministers reads "Recommended: ${n} ministers" on the short line ("${l.drawn}")`);
          } else g.check(l.drawn === l.words && l.names.every((w) => l.drawn.includes(w)), `${k}: the long line names every minister ("${l.drawn}")`);
          g.check(!/^Recommended:?$/.test(l.drawn), `${k}: never a bare "Recommended" ("${l.drawn}")`);
          g.check(l.names.every((w) => l.aria.toLowerCase().includes(w.toLowerCase()) && l.title.includes(w)), `${k}: the names are in the card's accessible name and the line's tooltip (${l.names.join(', ')})`);
        }
      }
    }
  } finally {
    await browser.close();
  }
  g.check(twos > 0, `${phone ? 'the phone' : 'desk and Map mode'}: the month has a line backed by two ministers (${twos} seen)`);
  for (const k of MUST_SHORT.filter((x) => x.endsWith('390x844') === phone))
    g.check(met.has(k), `${k}: the short line of a line backed by two ministers is met (met on ${[...met].join(', ') || 'none'})`);
}

await run('F-05-172', async (g) => {
  for (const phone of [false, true]) {
    try {
      await sweep(g, phone);
    } catch (e) {
      g.check(false, `${phone ? 'the phone' : 'desk and Map mode'}: threw ${e.message.split('\n')[0]}`);
    }
  }
});
