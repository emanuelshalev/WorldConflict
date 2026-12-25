// F-05-222: the strip's stack chip said Free while Choose all recommended spent capital. At
// 1440x900, seed HC-USA-BEN01, month 2, the chip read "+3 3 more · Free" before and after the press,
// while Choose all recommended (5) chose its three things at 4 capital (6 of 6 down to 2). The chip
// states what the stack spends at Execute as it stands. Guard, on that seat and month (one month
// resolved with the default answers), at 1920x1080, 1440x900 and 1024x768, in three capital states:
//  - as the month opens, the stack left alone: the chip says Free, and capital left is unchanged by it;
//  - Choose all recommended at full capital: the chip's price is the capital the press took (the
//    band's "left" before minus after), never Free when it took any;
//  - low capital (two orders of the player's own first take 4): Choose all recommended keeps what it
//    can afford, and the chip's price is again exactly what the press took;
//  - no page errors.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-222.mjs <outDir> <baseUrl> <apiUrl>
import { apiSave, args, openSaved, run } from './_lib.mjs';

const { api, base } = args('F-05-222');
const SEAT = { flashpointId: 'hormuz-convoy', countryId: 'USA', seedCode: 'HC-USA-BEN01' };
const SIZES = ['1920x1080', '1440x900', '1024x768'];

/** Runs in the page: the chip's text and price, and the band's capital left. */
const READ_JS = () => {
  const chip = document.querySelector('.month-bar .see-all .mb-see-t')?.textContent?.trim() ?? '';
  const m = /· (Free|Gives ◆ (\d+)|◆ (\d+))$/.exec(chip);
  const price = !m ? null : m[1] === 'Free' ? 0 : m[2] ? -Number(m[2]) : Number(m[3]);
  const band = document.querySelector('.state-band, [data-region="state"]')?.textContent ?? '';
  const left = /left ◆ (-?\d+) of/.exec(band);
  return { chip, price, left: left ? Number(left[1]) : null };
};

async function choose(p) {
  await p.getByRole('button', { name: /^Choose all recommended/ }).first().click();
  await p.waitForTimeout(900);
}

await run('F-05-222', async (g) => {
  const sv = await apiSave(api, 1, SEAT, 'f05222');
  for (const size of SIZES) {
    // Full capital: as the month opens, then Choose all recommended
    {
      const { browser, page: p, errors } = await openSaved(base, size, sv);
      try {
        const a = await p.evaluate(READ_JS);
        g.check(a.price === 0, `${size} month 2, the stack left alone: the chip says Free ("${a.chip}")`);
        await choose(p);
        const b = await p.evaluate(READ_JS);
        const took = (a.left ?? 0) - (b.left ?? 0);
        g.check(took > 0, `${size} month 2: Choose all recommended takes capital (${a.left} to ${b.left} left)`);
        g.check(b.price === took, `${size} month 2, full capital: the chip's price is what Choose all recommended took ("${b.chip}", took ◆ ${took})`);
        g.check(errors.length === 0, `${size} full capital: no page errors (${errors.slice(0, 2).join(' | ')})`);
      } finally {
        await browser.close();
      }
    }
    // Low capital: two orders of the player's own first, then Choose all recommended
    {
      const { browser, page: p, errors } = await openSaved(base, size, sv);
      try {
        await p.evaluate(() => {
          const st = window.__wcStore.getState();
          for (const type of ['INTEL_SABOTAGE', 'INTEL_MISINFORMATION']) st.addPendingAction({ type, targetCountryId: 'IRN', label: type, origin: 'player' });
        });
        await p.waitForTimeout(700);
        const a = await p.evaluate(READ_JS);
        g.check(a.left !== null && a.left <= 2, `${size} month 2: two own orders leave little capital (${a.left} left)`);
        g.check(a.price === 0, `${size} month 2, low capital, the stack left alone: the chip says Free ("${a.chip}")`);
        await choose(p);
        const b = await p.evaluate(READ_JS);
        const took = (a.left ?? 0) - (b.left ?? 0);
        g.check(b.left !== null && b.left >= 0, `${size} month 2, low capital: Choose all recommended keeps what it can afford (${b.left} left)`);
        g.check(b.price === took, `${size} month 2, low capital: the chip's price is what Choose all recommended took ("${b.chip}", took ◆ ${took})`);
        g.check(errors.length === 0, `${size} low capital: no page errors (${errors.slice(0, 2).join(' | ')})`);
      } finally {
        await browser.close();
      }
    }
  }
});
