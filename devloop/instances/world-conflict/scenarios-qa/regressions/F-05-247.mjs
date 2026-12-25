// F-05-247: after a part Choose all recommended at low capital, the review (Check what will happen)
// listed the recommended orders under Not decided as "Not given unless you choose them (their ◆ 2 is
// not spent)" while two of them were chosen, carried out and paid: its rows skipped an order group
// until every order in it was chosen. Guard, on HC-USA-BEN01 month 2 (one month resolved with the
// default answers), at 1920x1080, 1440x900 and 1024x768:
//  - full capital, one recommended order chosen by itself (part chosen), then Choose all recommended
//    (all chosen); low capital (Sabotage Iran and Destabilize Iran first, 2 each), then Choose all
//    recommended, which keeps what it can afford (part chosen);
//  - each time, the review's You chose rows add up to the capital the month spends (the bank less
//    the band's left), so the press's capital is all in them; a Not decided order group names only
//    the orders still to choose and claims only their capital;
//  - after Execute, every order of the player's that the month carried out is one of the review's
//    You chose rows (each session on a fresh save, as Execute saves over it);
//  - no page errors.
//   node devloop/instances/world-conflict/scenarios-qa/regressions/F-05-247.mjs <outDir> <baseUrl> <apiUrl>
import { apiSave, args, openSaved, run } from './_lib.mjs';

const { api, base } = args('F-05-247');
const SEAT = { flashpointId: 'hormuz-convoy', countryId: 'USA', seedCode: 'HC-USA-BEN01' };
const SIZES = ['1920x1080', '1440x900', '1024x768'];

/** Runs in the page: the review's rows, the bank and the band's left, the group's row, the orders. */
const REVIEW_JS = async () => {
  const { pcCost } = await import('/src/lib/actions.ts');
  const st = window.__wcStore.getState();
  const price = (t) => (t === 'Free' ? 0 : /^Gives ◆ \d+$/.test(t) ? -Number(/\d+/.exec(t)[0]) : Number(/◆ (\d+)/.exec(t)?.[1] ?? NaN));
  const chose = [...document.querySelectorAll('section[aria-label="You chose"] li[data-review-row="chose"]')].map((li) => ({
    a: li.querySelector('.rv-a b')?.textContent?.trim() ?? '',
    cost: price(li.querySelector('[data-rv-cost]')?.textContent?.trim() ?? ''),
  }));
  const group = document.querySelector('section[aria-label="Not decided"] li[data-review-row="orders"]');
  const left = /left ◆ (-?\d+) of/.exec(document.querySelector('[data-region="state"]')?.textContent ?? '');
  const order = (a) => ({ key: `${a.type}:${a.targetCountryId ?? ''}`, label: a.label, cost: pcCost(a.type) });
  return {
    chose,
    total: chose.reduce((sum, r) => sum + r.cost, 0),
    bank: st.worldState.politicalCapital,
    left: left ? Number(left[1]) : null,
    group: group ? group.textContent.replace(/\s+/g, ' ').trim() : null,
    open: st.pendingActions.filter((a) => a.origin === 'staff' && a.proposed).map(order),
    committed: st.pendingActions.filter((a) => !a.proposed).map(order),
  };
};

async function toReview(p) {
  await p.evaluate(() => window.__wcStore.setState({ review: true }));
  await p.waitForTimeout(700);
}
async function toDesk(p) {
  await p.evaluate(() => window.__wcStore.setState({ review: false }));
  await p.waitForTimeout(500);
}

/**
 * The review's checks for one state. Every chosen order is a You chose row at its price; with sum,
 * the rows add up to what the month spends. A Not decided order group names only the orders still
 * to choose and claims only their capital. Returns the orders in You chose (type:target).
 */
async function checkReview(g, p, at, sum) {
  await toReview(p);
  const r = await p.evaluate(REVIEW_JS);
  const inRows = r.committed.filter((c) => r.chose.some((x) => x.a === `Order: ${c.label}` && x.cost === c.cost));
  const out = r.committed.filter((c) => !inRows.includes(c));
  g.check(r.committed.length > 0 && out.length === 0, `${at}: every chosen order is a You chose row at its price (${r.committed.length} chosen; missing ${out.map((c) => c.label).join(', ') || 'none'})`);
  if (sum) {
    const spent = r.left === null ? NaN : r.bank - r.left;
    g.check(r.total === spent, `${at}: the You chose rows add up to what the month spends (rows ◆ ${r.total}; ${r.bank} less ${r.left} left is ◆ ${spent})`);
  }
  if (r.open.length) {
    // Its title counts the orders still to choose, and it names none of the chosen ones
    const n = Number(/^Recommended orders[^(]*\((\d+)\)/.exec(r.group ?? '')?.[1] ?? NaN);
    const ok = n === r.open.length && !r.committed.some((c) => r.group.includes(c.label));
    g.check(ok, `${at}: the Not decided order group counts only the ${r.open.length} still to choose ("${(r.group ?? 'no row').slice(0, 170)}")`);
    const claim = Number(/◆ (\d+) is not spent/.exec(r.group ?? '')?.[1] ?? 0);
    const theirs = r.open.reduce((s, o) => s + o.cost, 0);
    g.check(claim === theirs, `${at}: its capital claim is that of the orders still to choose (says ◆ ${claim}, theirs ◆ ${theirs})`);
  } else g.check(r.group === null, `${at}: nothing still to choose, and no order group under Not decided ("${(r.group ?? '').slice(0, 120)}")`);
  await toDesk(p);
  return inRows.map((c) => c.key);
}

/** Execute; every order of the player's the month carried out was one of the review's rows. */
async function execute(g, p, at, rows) {
  const before = await p.evaluate(() => window.__wcStore.getState().worldState.turn);
  await p.getByRole('button', { name: /^Execute month/ }).first().click();
  const done = await p.waitForFunction((t) => window.__wcStore.getState().worldState?.turn === t + 1, before, { timeout: 30000 }).then(
    () => true,
    () => false,
  );
  if (!g.check(done, `${at}: Execute runs the month`)) return;
  const carried = await p.evaluate(() => (window.__wcStore.getState().worldState.turnReport?.orders ?? []).filter((o) => o.ok).map((o) => `${o.type}:${o.target ?? ''}`));
  const missing = carried.filter((k) => !rows.includes(k));
  g.check(carried.length > 0 && missing.length === 0, `${at}: every order the month carried out was in the review's You chose (${carried.length} carried out; missing ${missing.join(', ') || 'none'})`);
}

await run('F-05-247', async (g) => {
  for (const size of SIZES) {
    // Full capital: one recommended order by itself (part chosen), then Choose all recommended, Execute
    {
      const sv = await apiSave(api, 1, SEAT, 'f05247');
      const { browser, page: p, errors } = await openSaved(base, size, sv);
      try {
        await p.evaluate(() => {
          const st = window.__wcStore.getState();
          const i = st.pendingActions.findIndex((a) => a.origin === 'staff' && a.proposed);
          if (i >= 0) st.approvePendingAction(i);
        });
        await p.waitForTimeout(500);
        await checkReview(g, p, `${size} full capital, one recommended order chosen`, false);
        await p.getByRole('button', { name: /^Choose all recommended/ }).first().click();
        await p.waitForTimeout(900);
        const rows = await checkReview(g, p, `${size} full capital, Choose all recommended`, true);
        await execute(g, p, `${size} full capital`, rows);
        g.check(errors.length === 0, `${size} full capital: no page errors (${errors.slice(0, 2).join(' | ')})`);
      } finally {
        await browser.close();
      }
    }
    // Low capital: Sabotage Iran and Destabilize Iran first, then Choose all recommended (part), Execute
    {
      const sv = await apiSave(api, 1, SEAT, 'f05247');
      const { browser, page: p, errors } = await openSaved(base, size, sv);
      try {
        await p.evaluate(() => {
          const st = window.__wcStore.getState();
          st.addPendingAction({ type: 'INTEL_SABOTAGE', targetCountryId: 'IRN', label: 'Sabotage Iran', origin: 'player' });
          st.addPendingAction({ type: 'INTEL_DESTABILIZE', targetCountryId: 'IRN', label: 'Destabilize Iran', origin: 'player' });
        });
        await p.waitForTimeout(600);
        await p.getByRole('button', { name: /^Choose all recommended/ }).first().click();
        await p.waitForTimeout(900);
        const open = await p.evaluate(() => window.__wcStore.getState().pendingActions.filter((a) => a.origin === 'staff' && a.proposed).length);
        g.check(open > 0, `${size} low capital: Choose all recommended keeps what it can afford, some recommended orders still to choose (${open})`);
        const rows = await checkReview(g, p, `${size} low capital, Choose all recommended`, true);
        await execute(g, p, `${size} low capital`, rows);
        g.check(errors.length === 0, `${size} low capital: no page errors (${errors.slice(0, 2).join(' | ')})`);
      } finally {
        await browser.close();
      }
    }
  }
});
