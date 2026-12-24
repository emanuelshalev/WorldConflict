// The key-by-screen matrix's shared part (F-05-186, F-05-187): where the step, the scroll and the
// focus land after each key, and whether anything behind an open layer can take the focus. The two
// guards split the screens: the desk's own (a step, Background, the review) and the month's layers
// (the result card, the debrief, the paper), each at 720x450 in Desk and Map mode and on the desk at
// 1440x900.
import { apiSave, openSaved } from './_lib.mjs';

export const LAYOUTS = [
  { size: '720x450', mode: 'desk' },
  { size: '720x450', mode: 'map' },
  { size: '1440x900', mode: 'desk' },
].filter((l) => !process.env.KEYS_LAYOUTS || process.env.KEYS_LAYOUTS.split(',').includes(`${l.size}-${l.mode}`));
// (KEYS_LAYOUTS=1440x900-desk,... runs some layouts while iterating; the registry runs all)

/** Runs in the page: the step, the layer, the scroll, Background and the focus. */
export const look = (page) =>
  page.evaluate(() => {
    const st = window.__wcStore.getState();
    const steps = [...document.querySelectorAll('.mb-steps .mb-step:not(.mb-exec)')];
    const layers = [...document.querySelectorAll('[aria-modal="true"]')].filter((e) => e.getClientRects().length);
    const layer = layers.at(-1) ?? null;
    const a = document.activeElement;
    const onBody = !a || a === document.body || a === document.documentElement;
    const game = document.querySelector('.game');
    // desk controls that could take the focus or a Tab stop under an open layer: drawn, enabled, not inert
    const open = layer && game ? [...game.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((e) => e.getClientRects().length && !e.disabled && !e.closest('[inert]')).length : 0;
    const first = document.querySelector('[data-region="item"] article.thing [data-region="answers"] .opt:not(:disabled)');
    const r = first?.getBoundingClientRect();
    const fr = onBody ? null : a.getBoundingClientRect();
    return {
      turn: st.worldState?.turn ?? -1,
      step: steps.findIndex((b) => b.getAttribute('aria-current') === 'step'),
      steps: steps.length,
      review: !!st.review,
      layer: layer ? String(layer.className).split(' ').filter((c) => c !== 'overlay')[0] || 'dialog' : '',
      sy: Math.round(window.scrollY + (game && game.scrollHeight > game.clientHeight ? game.scrollTop : 0)),
      bg: document.querySelector('[data-region="item"] [data-background]')?.getAttribute('aria-expanded') === 'true',
      onFirst: !!first && a === first,
      firstIn: !!r && r.top >= 0 && r.bottom <= innerHeight + 1,
      onNext: !!a?.matches('.mb-next, [data-next]'),
      inBg: !!a?.closest('.sc-bg'),
      onBgButton: !!a?.matches('[data-background]'),
      onBody,
      focusIn: !!fr && fr.width > 0 && fr.height > 0 && fr.bottom > 0 && fr.top < innerHeight && fr.right > 0 && fr.left < innerWidth,
      inLayer: !!layer && !onBody && layer.contains(a),
      behind: !!layer && !onBody && !layer.contains(a),
      open,
      focus: onBody ? '(the page)' : `${a.tagName.toLowerCase()} "${(a.getAttribute('aria-label') ?? a.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 34)}"`,
      orders: st.pendingActions.length,
      skipped: Object.keys(st.skipped ?? {}).length,
      picks: Object.keys(st.decisionChoices ?? {}).length,
    };
  });

/** A short line of where things are, for the check's message. */
export const where = (s) => `step ${s.step + 1}${s.review ? ' (the review)' : ''}${s.layer ? `, layer ${s.layer}` : ''}, ${s.sy} px down, focus ${s.focus}`;

/**
 * The checks every key passes on every screen: under an open layer the focus is in it and no desk
 * control can take it; with no layer the focus is drawn in view, never left on the page; a step that
 * changed opens at its top with the focus on its first answer in view.
 */
export function always(g, at, was, now) {
  if (now.layer) {
    g.check(now.inLayer, `${at}: the focus is in the open layer (${now.layer}), not behind it (${now.focus})`);
    g.check(now.open === 0, `${at}: nothing behind the open layer can take the focus (${now.open} desk controls reachable)`);
  } else g.check(!now.onBody && now.focusIn, `${at}: the focus is on a control in view (${now.focus})`);
  const moved = now.turn !== was.turn || now.step !== was.step || now.review !== was.review;
  if (moved && !now.layer && !now.review) g.check(now.sy === 0 && now.onFirst && now.firstIn, `${at}: the new step opens at its top with the focus on its first answer in view (${where(now)})`);
}

/** Opens a saved game at a layout, months already played. */
export async function openAt(api, base, { size, mode }, months, tag) {
  const sv = await apiSave(api, months, undefined, tag);
  const s = await openSaved(base, size, sv);
  if (mode === 'map') {
    await s.page.evaluate(() => window.__wcStore.setState({ deskMode: 'map' }));
    await s.page.waitForTimeout(1200);
  }
  return s;
}

/** Presses a key (Ctrl+Enter as written) and waits for the screen to settle. */
export async function press(page, key, wait = 650) {
  await page.keyboard.press(key);
  await page.waitForTimeout(wait);
  return look(page);
}
