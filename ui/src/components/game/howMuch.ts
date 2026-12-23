/**
 * Where "How much?" opens (design review 8.3 B2-c): over the chart's free area, at most its width,
 * next to the scene sheet, never over the order slip or any panel. Where the free area is too small
 * for a readable box (a phone, the short screen) it opens inside its card instead. Pure, so a unit
 * test holds it at 1024x768.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface HowMuchBox {
  /** 'over' the chart's free area, or 'inline' under the card. */
  mode: 'over' | 'inline';
  x: number;
  y: number;
  w: number;
  /** The most it may grow down before it scrolls. */
  maxH: number;
}

const PAD = 8;
const MIN_W = 220;
const MIN_H = 200;

/** Read the chart's free area from its `data-chart-free` attribute ("x y w h", page pixels). */
export function freeOfChart(el: Element | null): Rect | null {
  const v = el?.getAttribute('data-chart-free')?.split(/\s+/).map(Number);
  if (!v || v.length !== 4 || v.some((n) => !Number.isFinite(n))) return null;
  const [x, y, w, h] = v;
  return { x, y, w, h };
}

/**
 * The box: as wide as `want` but never wider than the free area less its padding, starting at the
 * free area's left edge (beside the sheet), at the card's height where it fits, moved up when it
 * would run past the free area's bottom. `avoid` (the slip, the panels) is cut out of the area
 * from the side it overlaps.
 */
export function howMuchBox(anchor: Rect, free: Rect | null, avoid: readonly Rect[], view: { w: number; h: number }, want = 340, needH = 220): HowMuchBox {
  const area = { ...(free ?? { x: 0, y: 0, w: view.w, h: view.h }) };
  for (const r of avoid) {
    if (r.y >= area.y + area.h || r.y + r.h <= area.y) continue;
    // A panel reaching into the area from the right or the left narrows it
    if (r.x > area.x && r.x < area.x + area.w) area.w = r.x - area.x;
    else if (r.x <= area.x && r.x + r.w > area.x) {
      const cut = r.x + r.w - area.x;
      area.x += cut;
      area.w -= cut;
    }
  }
  const w = Math.min(want, area.w - 2 * PAD);
  if (w < MIN_W || area.h - 2 * PAD < MIN_H) return { mode: 'inline', x: anchor.x, y: anchor.y + anchor.h, w: anchor.w, maxH: needH };
  const top = area.y + PAD;
  const bottom = area.y + area.h - PAD;
  const h = Math.min(needH, bottom - top);
  const y = Math.max(top, Math.min(anchor.y, bottom - h));
  return { mode: 'over', x: area.x + PAD, y, w, maxH: bottom - y };
}
