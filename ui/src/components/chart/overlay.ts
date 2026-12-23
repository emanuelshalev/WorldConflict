/**
 * What draws on the chart's camera, in screen px (B2): the marks as paths with their number
 * badges, then every label through the one placement pass (chips.ts). A country off the chart is
 * reached at the free area's edge, at its bearing from the frame's centre, and below the Home
 * inset, so no line and no badge ever starts in or crosses the inset (design review 8.3 B2-a).
 * Pure: the Chart measures the screen, this lays it out; tests/ui/chart-marks.spec.ts checks it.
 */
import { type Box, type LabelItem, type Placement, measure, placeLabels } from './chips';
import { type Rect, type View, type XY, project, toScreen } from './projection';
import type { Anchor, ChartChip, ChartMark, ChartPhase, ChartSubject, LonLat, MarkShape, MarkStyle, MarkTone } from './types';

export interface DrawnMark {
  id: string;
  step: number;
  d: string;
  from: XY;
  to: XY;
  badge: XY;
  tone: MarkTone;
  shape: MarkShape;
  style: MarkStyle;
  /** The target is off the chart: the line ends at the edge with an arrow. */
  edge: boolean;
}

export interface OverlayInput {
  subject: ChartSubject;
  phase: ChartPhase;
  marks: ChartMark[];
  chips: ChartChip[];
  view: View;
  free: Rect;
  capitals: Record<string, LonLat>;
  places: Record<string, LonLat>;
  /** Places to draw with a dot and a name (not seas), and sea names. */
  placeLabels?: Array<{ name: string; at: LonLat; sea?: boolean; small?: boolean }>;
  /** Country names at their label points, the subject first. */
  names?: Array<{ id: string; text: string; at: LonLat; war?: boolean }>;
  /** The Home inset's box, when it shows (the player's country off the chart). */
  inset: Box | null;
  /** Other boxes on the chart: the legend, the compass. */
  obstacles: Box[];
  small: boolean;
  rem: number;
  /** The event pin and its words (placed first, with the places). */
  pin?: { at: LonLat; text: string };
  /** Graticule figures at the free area's top and right (wide screens). */
  ticks?: boolean;
}

export interface Overlay {
  marks: DrawnMark[];
  labels: Placement;
  /** Home figures shown in the Home inset (wide screens with the player's country off the chart). */
  homeChips: ChartChip[];
  /** Screen points of the places and capitals drawn with a dot. */
  dots: Array<{ id: string; at: XY; kind: 'city' | 'pin' }>;
}

const inRect = (p: XY, r: Rect, m = 0) => p[0] >= r.x - m && p[0] <= r.x + r.w + m && p[1] >= r.y - m && p[1] <= r.y + r.h + m;
export const inBox = (p: XY, b: Box, m = 0) => p[0] >= b.x - m && p[0] <= b.x + b.w + m && p[1] >= b.y - m && p[1] <= b.y + b.h + m;

/** Where the ray from the free area's centre towards `p` leaves the area (`m` px inside it). */
export function edgePoint(p: XY, free: Rect, m = 6): XY {
  const cx = free.x + free.w / 2;
  const cy = free.y + free.h / 2;
  const dx = p[0] - cx;
  const dy = p[1] - cy;
  const hw = free.w / 2 - m;
  const hh = free.h / 2 - m;
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return [cx + dx * t, cy + dy * t];
}

/** An off-chart point moved below the inset when its edge point falls on the inset. */
function clearOfInset(p: XY, inset: Box | null, free: Rect): XY {
  if (!inset || !inBox(p, inset, 8)) return p;
  // On the left edge: below the inset; on the top edge: right of it
  if (p[0] <= inset.x + inset.w / 2 || p[1] > inset.y + inset.h / 2) return [p[0], Math.min(free.y + free.h - 8, inset.y + inset.h + 16)];
  return [Math.min(free.x + free.w - 8, inset.x + inset.w + 16), p[1]];
}

export function anchorPoint(a: Anchor, inp: OverlayInput): { p: XY; edge: boolean } | null {
  const ll = 'place' in a ? inp.places[a.place] : 'country' in a ? inp.capitals[a.country] : inp.capitals[inp.subject.home];
  if (!ll) return null;
  const s = toScreen(inp.view, project(ll));
  if (inRect(s, inp.free, -6) && !(inp.inset && inBox(s, inp.inset, 4))) return { p: s, edge: false };
  return { p: clearOfInset(edgePoint(s, inp.free), inp.inset, inp.free), edge: true };
}

function curve(a: XY, b: XY, bend: number): { d: string; at: (t: number) => XY } {
  const mx = (a[0] + b[0]) / 2;
  const my = (a[1] + b[1]) / 2;
  const cx = mx - (b[1] - a[1]) * bend;
  const cy = my + (b[0] - a[0]) * bend;
  const at = (t: number): XY => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * cx + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * cy + t * t * b[1]];
  return { d: `M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`, at };
}

const BEND: Record<MarkShape, number> = { arc: 0.28, line: 0.14, dot: -0.2, pin: 0 };

/** A curve that stays out of the inset: its bend, then the other way, then straight. */
function clearCurve(a: XY, b: XY, shape: MarkShape, inset: Box | null) {
  for (const bend of [BEND[shape], -BEND[shape], 0]) {
    const c = curve(a, b, bend);
    if (!inset) return c;
    let hit = false;
    for (let i = 0; i <= 24 && !hit; i++) hit = inBox(c.at(i / 24), inset, 2);
    if (!hit) return c;
  }
  return null;
}

/** Lay out the marks and every label on the chart for one screen. */
export function layoutOverlay(inp: OverlayInput): Overlay {
  const drawn: DrawnMark[] = [];
  const badges: Box[] = [];
  const items: LabelItem[] = [];
  const homeOff = (() => {
    const h = inp.capitals[inp.subject.home];
    return !h || !inRect(toScreen(inp.view, project(h)), inp.free, -6);
  })();
  for (const m of inp.marks) {
    const to = anchorPoint(m.to, inp);
    if (!to) continue;
    if (m.shape === 'pin' || (m.from && JSON.stringify(m.from) === JSON.stringify(m.to))) {
      // A ring on one place: a relations key, or a move at home (at the edge when home is off the chart)
      const badge: XY = [to.p[0] + 11, to.p[1] - 11];
      drawn.push({ id: m.id, step: m.step, d: '', from: to.p, to: to.p, badge, tone: m.tone, shape: 'pin', style: m.style, edge: to.edge });
      badges.push({ x: badge[0] - 9, y: badge[1] - 9, w: 18, h: 18 });
      if (m.label) items.push({ id: `mk:${m.id}`, kind: 'mark', text: m.label, at: to.p, ...measure(m.label, 'mark', inp.rem, inp.small), rank: m.step });
      continue;
    }
    let from = anchorPoint(m.from, inp);
    if (!from) continue;
    let c = clearCurve(from.p, to.p, m.shape, inp.inset);
    if (!c && inp.inset) {
      // Last resort: enter from the top edge just right of the inset
      from = { p: [Math.min(inp.free.x + inp.free.w - 8, inp.inset.x + inp.inset.w + 16), inp.free.y + 4], edge: true };
      c = clearCurve(from.p, to.p, m.shape, inp.inset) ?? curve(from.p, to.p, 0);
    }
    if (!c) continue;
    let badge = c.at(0.5);
    if (inp.inset && inBox(badge, inp.inset, 10)) badge = c.at(0.75);
    drawn.push({ id: m.id, step: m.step, d: c.d, from: from.p, to: to.p, badge, tone: m.tone, shape: m.shape, style: m.style, edge: to.edge });
    badges.push({ x: badge[0] - 9, y: badge[1] - 9, w: 18, h: 18 });
    if (m.label) items.push({ id: `mk:${m.id}`, kind: 'mark', text: to.edge ? `${m.label} ›` : m.label, at: to.p, ...measure(m.label, 'mark', inp.rem, inp.small), rank: m.step });
  }
  // The places and the capitals of the subject, each a dot and a name
  const dots: Overlay['dots'] = [];
  if (inp.pin) {
    const s = toScreen(inp.view, project(inp.pin.at));
    if (inRect(s, inp.free, -8)) {
      dots.push({ id: 'pin', at: s, kind: 'pin' });
      badges.push({ x: s[0] - 6, y: s[1] - 6, w: 12, h: 12 });
      items.push({ id: 'pin', kind: 'place', text: inp.pin.text, at: s, ...measure(inp.pin.text, 'mark', inp.rem, inp.small), rank: -1 });
    }
  }
  for (const pl of inp.placeLabels ?? []) {
    const s = toScreen(inp.view, project(pl.at));
    if (!inRect(s, inp.free, -8) || (inp.inset && inBox(s, inp.inset, 6))) continue;
    if (pl.sea) {
      items.push({ id: `sea:${pl.name}`, kind: 'sea', text: pl.name, at: s, ...measure(pl.name, 'sea', inp.rem, inp.small) });
      continue;
    }
    dots.push({ id: pl.name, at: s, kind: 'city' });
    badges.push({ x: s[0] - 4, y: s[1] - 4, w: 8, h: 8 });
    items.push({ id: `pl:${pl.name}`, kind: 'place', text: pl.name, at: s, ...measure(pl.name, 'place', inp.rem, inp.small) });
  }
  // Chips: the home figures go in the Home inset on a wide screen with home off the chart
  const homeChips: ChartChip[] = [];
  for (const c of inp.chips) {
    if ('home' in c.at && homeOff && inp.inset) {
      homeChips.push(c);
      continue;
    }
    const a = anchorPoint(c.at, inp);
    const text = a?.edge ? `‹ ${c.text}` : c.text;
    const at: XY = a ? a.p : [inp.free.x + inp.free.w / 2, inp.free.y + inp.free.h - 20];
    items.push({ id: `ch:${c.id}`, kind: 'chip', text, at, ...measure(text, 'chip', inp.rem, inp.small, c.step), rank: c.rank ?? c.step ?? 0, step: c.step });
  }
  for (const n of inp.names ?? []) {
    const s = toScreen(inp.view, project(n.at));
    if (!inRect(s, inp.free, -10) || (inp.inset && inBox(s, inp.inset, 6))) continue;
    items.push({ id: `nm:${n.id}`, kind: 'name', text: n.text, at: s, ...measure(n.text, 'name', inp.rem, inp.small) });
  }
  if (inp.ticks && !inp.small) {
    for (let lon = -180; lon <= 180; lon += 5) {
      const x = toScreen(inp.view, project([lon, 0]))[0];
      if (x > inp.free.x + 30 && x < inp.free.x + inp.free.w - 30) {
        const t = `${Math.abs(lon)}°${lon < 0 ? 'W' : 'E'}`;
        items.push({ id: `tk:x${lon}`, kind: 'tick', text: t, at: [x + 14, inp.free.y + 14], ...measure(t, 'tick', inp.rem, false) });
      }
    }
    for (let lat = -75; lat <= 75; lat += 5) {
      const y = toScreen(inp.view, project([0, lat]))[1];
      if (y > inp.free.y + 30 && y < inp.free.y + inp.free.h - 30) {
        const t = `${Math.abs(lat)}°${lat < 0 ? 'S' : 'N'}`;
        items.push({ id: `tk:y${lat}`, kind: 'tick', text: t, at: [inp.free.x + inp.free.w - 26, y - 8], ...measure(t, 'tick', inp.rem, false) });
      }
    }
  }
  const obstacles = [...inp.obstacles, ...badges, ...(inp.inset ? [inp.inset] : [])];
  const labels = placeLabels(items, inp.free, obstacles, inp.rem, inp.small);
  return { marks: drawn, labels, homeChips, dots };
}
