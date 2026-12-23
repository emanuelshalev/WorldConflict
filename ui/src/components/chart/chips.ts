/**
 * One placement pass for every label on the chart (design review 8.3 B2-b), in this order: places
 * and the marks' labels, the chips, the sea and country names, the graticule last. Each label tries
 * spots around its anchor and takes the first that overlaps nothing placed and stays inside the
 * chart's free area. A name or a graticule figure that finds none is dropped; a chip that finds
 * none is folded into one counted "+n" chip that opens All the figures. Sizes are estimated from
 * the text (the chips and figures are monospace), and the chart draws each box at that size, so
 * what the pass checks is what the screen shows. Pure, no DOM: tests/ui/chart-chips.spec.ts.
 */
import type { Rect, XY } from './projection';

export type LabelKind = 'place' | 'mark' | 'chip' | 'name' | 'sea' | 'tick';
const ORDER: LabelKind[] = ['place', 'mark', 'chip', 'name', 'sea', 'tick'];

export interface LabelItem {
  id: string;
  kind: LabelKind;
  text: string;
  /** The anchor in px (the place, the line's end, the country's capital or its edge point). */
  at: XY;
  w: number;
  h: number;
  /** Lower goes first among labels of one kind (the card on screen before the others). */
  rank?: number;
  /** A number badge inside the chip (the card's step). */
  step?: number;
}

export interface Placed extends LabelItem {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Placement {
  placed: Placed[];
  /** Chips that found no spot, counted in `more`. */
  folded: LabelItem[];
  /** Names and figures that found no spot. */
  dropped: LabelItem[];
  /** The counted "+n" chip, when anything was folded. */
  more: Placed | null;
}

/** Font sizes in rem for each kind, on a wide screen and on a small one (390 wide or 560 tall). */
const FONT: Record<LabelKind, [number, number]> = { place: [0.74, 0.64], mark: [0.72, 0.62], chip: [0.74, 0.62], name: [0.74, 0.6], sea: [0.9, 0.7], tick: [0.62, 0.62] };
/** Average advance per character, in em (Geist Mono is 0.6; letter spacing added for names). */
const ADVANCE: Record<LabelKind, number> = { place: 0.58, mark: 0.6, chip: 0.6, name: 0.86, sea: 0.5, tick: 0.6 };
/** Horizontal and vertical padding plus border, in rem. */
const PAD: Record<LabelKind, [number, number]> = { place: [0.1, 0.1], mark: [0.9, 0.3], chip: [0.8, 0.4], name: [0.1, 0.1], sea: [0.1, 0.1], tick: [0, 0] };

export function fontRem(kind: LabelKind, small: boolean): number {
  return FONT[kind][small ? 1 : 0];
}

/** The box a label takes, in px, from its text (with a small margin so the text never outgrows it). */
export function measure(text: string, kind: LabelKind, rem: number, small: boolean, step?: number): { w: number; h: number } {
  const fs = fontRem(kind, small) * rem;
  const chars = Array.from(text).length;
  const badge = step !== undefined && kind === 'chip' ? 1.35 * rem : 0;
  const w = Math.ceil(chars * ADVANCE[kind] * fs * 1.04 + PAD[kind][0] * rem + badge + 2);
  const h = Math.ceil(Math.max(fs * 1.25, step !== undefined ? 1.05 * rem : 0) + PAD[kind][1] * rem + 2);
  return { w, h };
}

const meets = (a: Box, b: Box, gap = 2) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const inside = (a: Box, r: Rect) => a.x >= r.x && a.y >= r.y && a.x + a.w <= r.x + r.w && a.y + a.h <= r.y + r.h;

/** Spots to try, nearest first: under, over, right, left of the anchor, then further out. */
function candidates(it: LabelItem, free: Rect): Array<{ x: number; y: number }> {
  const { w, h } = it;
  const [ax, ay] = it.at;
  const centre = it.kind === 'name' || it.kind === 'sea' || it.kind === 'tick';
  const base: Array<[number, number]> = centre
    ? [
        [ax - w / 2, ay - h / 2],
        [ax - w / 2, ay - h / 2 - h],
        [ax - w / 2, ay + h / 2],
        [ax - w / 2 + w / 3, ay - h / 2],
        [ax - w / 2 - w / 3, ay - h / 2],
      ]
    : [
        [ax - w / 2, ay + 8],
        [ax - w / 2, ay - 8 - h],
        [ax + 10, ay - h / 2],
        [ax - 10 - w, ay - h / 2],
      ];
  const out: Array<{ x: number; y: number }> = [];
  const step = h + 3;
  const dxs = [0, 30, -30, 60, -60, 100, -100, 150, -150];
  const rings = centre ? 1 : 6;
  for (const [bx, by] of base) out.push({ x: bx, y: by });
  if (!centre) {
    for (let r = 1; r <= rings; r++)
      for (const dx of dxs)
        for (const dy of [r * step, -r * step]) out.push({ x: ax - w / 2 + dx, y: ay + 8 + dy });
  }
  // Keep a spot inside the free area horizontally rather than drop it (a chip at the edge slides in)
  return out.map((p) => ({ x: Math.min(Math.max(p.x, free.x), free.x + free.w - w), y: p.y }));
}

/**
 * Place every label: `obstacles` are boxes already on the chart (the Home inset, the legend, the
 * compass, the pin's callout, the marks' number badges). Deterministic for the same input.
 */
export function placeLabels(items: LabelItem[], free: Rect, obstacles: Box[], rem = 16, small = false): Placement {
  const area: Rect = { x: free.x + 4, y: free.y + 4, w: free.w - 8, h: free.h - 8 };
  const sorted = [...items].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.rank ?? 0) - (b.rank ?? 0));
  const taken: Box[] = [...obstacles];
  const placed: Placed[] = [];
  const folded: LabelItem[] = [];
  const dropped: LabelItem[] = [];
  const tryPlace = (it: LabelItem): Placed | null => {
    if (it.w > area.w || it.h > area.h) return null;
    for (const c of candidates(it, area)) {
      const b = { x: c.x, y: c.y, w: it.w, h: it.h };
      if (!inside(b, area)) continue;
      if (taken.some((t) => meets(b, t))) continue;
      return { ...it, x: b.x, y: b.y };
    }
    return null;
  };
  for (const it of sorted) {
    const p = tryPlace(it);
    if (p) {
      placed.push(p);
      taken.push(p);
    } else if (it.kind === 'chip') folded.push(it);
    else dropped.push(it);
  }
  // The counted rest: one "+n" chip in a corner of the free area; if no corner is free, the last
  // chip placed is folded too, until it fits (or nothing is left to fold)
  let more: Placed | null = null;
  while (folded.length) {
    const text = `+${folded.length} more`;
    const m = measure(text, 'chip', rem, small);
    const spots: Array<[number, number]> = [
      [area.x + area.w - m.w, area.y + area.h - m.h],
      [area.x + area.w - m.w, area.y],
      [area.x + area.w / 2 - m.w / 2, area.y + area.h - m.h],
      [area.x, area.y + area.h - m.h],
      [area.x, area.y],
    ];
    const free2 = spots.map(([x, y]) => ({ x, y, w: m.w, h: m.h })).find((b) => inside(b, area) && !taken.some((t) => meets(b, t)));
    if (free2) {
      more = { id: 'more', kind: 'chip', text, at: [free2.x, free2.y], w: m.w, h: m.h, x: free2.x, y: free2.y };
      break;
    }
    const lastChip = [...placed].reverse().find((p) => p.kind === 'chip');
    if (!lastChip) break;
    placed.splice(placed.indexOf(lastChip), 1);
    taken.splice(taken.indexOf(lastChip), 1);
    folded.push(lastChip);
  }
  return { placed, folded, dropped, more };
}
