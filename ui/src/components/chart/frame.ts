/**
 * The chart's frame (B2): the free area between the panels and the world box the camera frames.
 * Pure functions beside Chart.tsx, shared by the marks and the chips.
 */
import { type Box, type Rect, type View, fit, frameBox, padBox, project } from './projection';
import type { Anchor, ChartInsets, ChartSubject, LonLat } from './types';

export const EMPTY_INSETS: ChartInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** The free area: the chart's box less what its panels cover (as globeFit's gameInsets). */
export function measureInsets(el: HTMLElement): ChartInsets {
  const c = el.getBoundingClientRect();
  const out = { ...EMPTY_INSETS };
  const over = (r: DOMRect) => r.width > 0 && r.height > 0 && r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top;
  const at = (sel: string) => Array.from(document.querySelectorAll(sel)).map((n) => n.getBoundingClientRect()).filter(over);
  for (const r of at('[data-region="state"]')) if (r.top < c.top + c.height / 2) out.top = Math.max(out.top, r.bottom - c.top);
  for (const r of at('[data-map-panel="left"]')) if (r.height > c.height / 3) out.left = Math.max(out.left, r.right - c.left);
  for (const r of at('[data-map-panel="right"]')) if (r.height > c.height / 3) out.right = Math.max(out.right, c.right - r.left);
  for (const r of at('[data-region="list"], [data-region="bar"]')) if (r.top > c.top + c.height / 2) out.bottom = Math.max(out.bottom, c.bottom - r.top);
  return out;
}

/** Where an anchor is, in degrees (places come with the marks; a country is its capital). */
export function anchorLonLat(a: Anchor, subject: ChartSubject, capitals: Record<string, LonLat>, places: Record<string, LonLat> = {}): LonLat | null {
  if ('place' in a) return places[a.place] ?? null;
  if ('country' in a) return capitals[a.country] ?? null;
  return capitals[subject.home] ?? null;
}

/** The world box to frame: the subject's own frame, else its countries' capitals, padded. */
export function subjectBox(subject: ChartSubject, capitals: Record<string, LonLat>): Box {
  if (subject.frame) return frameBox(subject.frame);
  const ids = subject.countries.filter((id) => id !== subject.home);
  const pts = (ids.length ? ids : [subject.home]).map((id) => capitals[id]).filter(Boolean).map((p) => project(p as LonLat));
  if (!pts.length) return [0, 60, 1000, 420];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const b: Box = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  return padBox(b, 0.4, 60, 50);
}

/** The room the camera frames: the chart's box less the panels, with a margin. */
export function freeRect(w: number, h: number, ins: ChartInsets): Rect {
  return { x: ins.left, y: ins.top, w: Math.max(40, w - ins.left - ins.right), h: Math.max(40, h - ins.top - ins.bottom) };
}

/** Shrink a world box around its centre (the phone and the short screen frame closer). */
export function shrinkBox(b: Box, f: number): Box {
  return [b[0] + (b[2] * (1 - f)) / 2, b[1] + (b[3] * (1 - f)) / 2, b[2] * f, b[3] * f];
}

/**
 * The camera for a subject in a free area: its frame (the flashpoint's, else its countries'),
 * closer on a small screen or a narrow free area, fitted with a margin.
 */
export function cameraFor(subject: ChartSubject, capitals: Record<string, LonLat>, rect: Rect, small: boolean, frame?: readonly [number, number, number, number]): { box: Box; view: View } {
  const framed = subject.frame || !frame ? subject : { ...subject, frame };
  const full = subjectBox(framed, capitals);
  const box = small || rect.w < 520 ? shrinkBox(full, 0.72) : full;
  return { box, view: fit(box, rect, small ? 6 : 26) };
}
