/**
 * The chart's projection and camera (B2): Mercator onto a world 1000 units wide (the prototype's),
 * the camera that fits a frame into the free area between the panels, and the land as simplified
 * SVG paths, cached per feature so a phone projects each country once. Pure functions, no DOM.
 */
import type { LonLat } from './types';

export const WORLD_W = 1000;
const LAT_MAX = 85;

export type XY = [number, number];
/** A box in world units: x, y, width, height. */
export type Box = [number, number, number, number];
/** A rectangle in screen px. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The camera: world units to px as p * k + t. */
export interface View {
  k: number;
  tx: number;
  ty: number;
}

export const lonX = (lon: number) => ((lon + 180) / 360) * WORLD_W;
export function latY(lat: number): number {
  const l = Math.max(-LAT_MAX, Math.min(LAT_MAX, lat));
  return WORLD_W / 2 - (WORLD_W / (2 * Math.PI)) * Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360));
}
export const project = (p: LonLat): XY => [lonX(p[0]), latY(p[1])];

/** A frame [west, south, east, north] in degrees as a world box. */
export function frameBox(f: readonly [number, number, number, number]): Box {
  const [w, s, e, n] = f;
  const x0 = lonX(w);
  const y0 = latY(n);
  return [x0, y0, lonX(e) - x0, latY(s) - y0];
}

/** The camera that shows `box` whole and centred in `rect`, `pad` px inside it. */
export function fit(box: Box, rect: Rect, pad: number): View {
  const k = Math.max(0.01, Math.min((rect.w - 2 * pad) / box[2], (rect.h - 2 * pad) / box[3]));
  return { k, tx: rect.x + (rect.w - box[2] * k) / 2 - box[0] * k, ty: rect.y + (rect.h - box[3] * k) / 2 - box[1] * k };
}

export const toScreen = (v: View, p: XY): XY => [v.tx + p[0] * v.k, v.ty + p[1] * v.k];
export const transform = (v: View) => `translate(${v.tx.toFixed(2)}px, ${v.ty.toFixed(2)}px) scale(${v.k.toFixed(4)})`;

/** The camera halfway between two (zoomed on the geometric mean, centred on the frame's centre). */
export function midView(from: View, to: View, box: Box): View {
  const k = Math.sqrt(from.k * to.k);
  const cx = box[0] + box[2] / 2;
  const cy = box[1] + box[3] / 2;
  const sx = (from.tx + cx * from.k + to.tx + cx * to.k) / 2;
  const sy = (from.ty + cy * from.k + to.ty + cy * to.k) / 2;
  return { k, tx: sx - cx * k, ty: sy - cy * k };
}

/** Grow a box to at least `minW` by `minH` world units and by `pad` of its size on each side. */
export function padBox(b: Box, pad: number, minW: number, minH: number): Box {
  const w = Math.max(minW, b[2] * (1 + 2 * pad));
  const h = Math.max(minH, b[3] * (1 + 2 * pad));
  return [b[0] + b[2] / 2 - w / 2, b[1] + b[3] / 2 - h / 2, w, h];
}

/** The smallest box around points (world units). */
export function boxOf(points: XY[]): Box | null {
  if (!points.length) return null;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return [x0, y0, x1 - x0, y1 - y0];
}

export const boxesMeet = (a: Box, b: Box) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

// ----------------------------------------------------------------------------
// The land
// ----------------------------------------------------------------------------
type Ring = number[][];
export interface LandShape {
  id: string;
  /** The path in world units. */
  d: string;
  box: Box;
}

function polygons(g: GeoJSON.Geometry | null): Ring[][] {
  if (!g) return [];
  if (g.type === 'Polygon') return [g.coordinates as Ring[]];
  if (g.type === 'MultiPolygon') return g.coordinates as Ring[][];
  return [];
}

/** One feature as a path, vertices closer than `tol` world units dropped (about 1 px in the Gulf frame). */
export function shapeOf(id: string, g: GeoJSON.Geometry | null, tol = 0.06): LandShape | null {
  let d = '';
  const all: XY[] = [];
  for (const poly of polygons(g)) {
    for (const ring of poly) {
      let last: XY | null = null;
      let part = '';
      let n = 0;
      for (let i = 0; i < ring.length; i++) {
        const p = project([ring[i][0], ring[i][1]]);
        const end = i === ring.length - 1;
        if (last && !end && Math.abs(p[0] - last[0]) < tol && Math.abs(p[1] - last[1]) < tol) continue;
        part += `${n ? 'L' : 'M'}${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
        all.push(p);
        last = p;
        n++;
      }
      if (n > 2) d += `${part}Z`;
    }
  }
  const box = boxOf(all);
  return d && box ? { id, d, box } : null;
}

const shapeCache = new WeakMap<object, LandShape[]>();

/** Every country of the world file as a path, projected once per file. */
export function landShapes(geo: GeoJSON.FeatureCollection, idOf: (f: GeoJSON.Feature) => string): LandShape[] {
  const hit = shapeCache.get(geo);
  if (hit) return hit;
  const out: LandShape[] = [];
  for (const f of geo.features) {
    const s = shapeOf(idOf(f), f.geometry);
    if (s) out.push(s);
  }
  shapeCache.set(geo, out);
  return out;
}

/** The world box the camera shows in a rect (to draw only the countries in view). */
export function viewBox(v: View, rect: Rect): Box {
  return [(rect.x - v.tx) / v.k, (rect.y - v.ty) / v.k, rect.w / v.k, rect.h / v.k];
}

/** Ground distance in km of `px` screen px at latitude `lat` (for the scale bar). */
export function kmPerPx(v: View, lat: number): number {
  const degPerUnit = 360 / WORLD_W;
  return (degPerUnit * 111.32 * Math.cos((lat * Math.PI) / 180)) / v.k;
}
