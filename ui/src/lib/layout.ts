import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { create } from 'zustand';

/**
 * The layout system of the game screen (design-layout.md, D-80, RS-008). The same breakpoints as
 * styles/layout.css (L-20): P <= 700 < T <= 1279 < L <= 1599 < D <= 2239 < W <= 3199 < U; short
 * <= 820 tall, tall >= 900, tall-plus >= 1200, tall-max >= 1300. No other width appears in the
 * game screen's code. The fit rule of the Plan (L-10) is `useFitPlan`.
 */

export type LayoutClass = 'P' | 'T' | 'L' | 'D' | 'W' | 'U';

export const BP = { P: 700, T: 1279, L: 1599, D: 2239, W: 3199, low: 560, short: 820, tall: 900, tallPlus: 1200, tallMax: 1300 } as const;

export interface Layout {
  cls: LayoutClass;
  width: number;
  height: number;
  /**
   * The short screen (layout guideline, iteration 5 layout.md 4.3): 560 px tall or less and wider
   * than a phone. One pinned line only (the state); the strip, the scene and the Plan are in the
   * page's flow, which may scroll; the answers never need it.
   */
  low: boolean;
  short: boolean;
  tall: boolean;
  tallPlus: boolean;
  tallMax: boolean;
  /** The List is a column (D and up). */
  listColumn: boolean;
  /** The Plan is a rail on the desk (L and up); below it is the bar (L-11). */
  planRail: boolean;
  /** Map mode: the Plan floats on the right (D and up); below it is the bar. */
  mapFloat: boolean;
  /** Map mode: the List sits under the Thing card (W and up, 1200 tall). */
  mapList: boolean;
}

export function layoutFor(width: number, height: number): Layout {
  const cls: LayoutClass = width <= BP.P ? 'P' : width <= BP.T ? 'T' : width <= BP.L ? 'L' : width <= BP.D ? 'D' : width <= BP.W ? 'W' : 'U';
  const at = (c: LayoutClass) => 'PTLDWU'.indexOf(cls) >= 'PTLDWU'.indexOf(c);
  return {
    cls,
    width,
    height,
    low: cls !== 'P' && height <= BP.low,
    short: height <= BP.short,
    tall: height >= BP.tall,
    tallPlus: height >= BP.tallPlus,
    tallMax: height >= BP.tallMax,
    // Iteration 5: the List is the step strip at every size (layout.md 4.4); no column beside the scene
    listColumn: false,
    planRail: at('L'),
    mapFloat: at('D'),
    mapList: at('W') && height >= BP.tallPlus,
  };
}

const read = () => (typeof window === 'undefined' ? layoutFor(1440, 900) : layoutFor(window.innerWidth, window.innerHeight));

/** One store for the whole screen, updated on resize (every region reads the same class). */
export const useLayoutStore = create<Layout>(() => read());
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('resize', () => {
    const next = read();
    const cur = useLayoutStore.getState();
    if (next.width !== cur.width || next.height !== cur.height) useLayoutStore.setState(next, true);
  });
}

export function useLayout(): Layout {
  return useLayoutStore();
}

/**
 * Where a keyboard is in use (layout guideline, Keyboard and focus): a fine pointer, or after a key
 * press. Shortcuts are shown on the controls they press only then, never on a touch screen (Ruth's
 * tablet). The class `kbd` goes on the root on the first key press and leaves on a touch; CSS shows
 * the key caps under `html.kbd` or `(hover: hover) and (pointer: fine)`.
 */
export function keyboardInUse(root: HTMLElement): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Shift') return;
    root.classList.add('kbd');
  };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === 'touch') root.classList.remove('kbd');
  };
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('pointerdown', onPointer, true);
  return () => {
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onPointer, true);
  };
}

export function useKeyboardInUse(): void {
  useEffect(() => (typeof document === 'undefined' ? undefined : keyboardInUse(document.documentElement)), []);
}

export type PlanSection = 'decided' | 'recommended' | 'skipped';

export interface PlanFit {
  /** Steps applied (L-10): 1 fold Skipped, 2 compact rows, 3 fold Decided, 4 fold Recommended. */
  level: number;
  /** The section opened with Show (accordion: the others fold), or null. */
  shown: PlanSection | null;
  show: (s: PlanSection | null) => void;
  folded: (s: PlanSection) => boolean;
  compact: boolean;
  /** A section opened with Show that still does not fit: its rows drop their second line. */
  tight: boolean;
}

/**
 * The fit rule (L-10, supersedes QA3-S3-3): when the Plan's sections do not fit above the Execute
 * block, fold Skipped, then compact the rows, then fold Decided, then fold Recommended, until they
 * fit; re-run on every resize of the list and every change of the plan (`key`). A folded section
 * keeps its heading, count, summary and Show; Show opens it and folds the others. The list never
 * scrolls (`overflow: hidden`, no `auto`).
 */
/**
 * The fit loop shared by the Plan (L-10) and the Thing: raise the level one step at a time while
 * the element's content is taller than its box, from 0 again whenever the content (`key`), the
 * room (its size) or the fonts change. The element itself never scrolls. `also`: more elements whose
 * overflow counts too (the map card inside the left column: the column is the room, the card and the
 * List under it share it), measured but not watched for size.
 */
/**
 * `roomFromParent`: the element takes its content's height up to a max (the desk's scene sheet, the
 * layout ruling 2.6), so its own height changes with the level: the room is then its parent's size,
 * or each step would read as a new room and start the level again from 0.
 */
export function useFitLevel(ref: RefObject<HTMLElement | null>, key: string, max: number, also: Array<RefObject<HTMLElement | null>> = [], watchChildren = false, roomFromParent = false): number {
  const [size, setSize] = useState('');
  // Web fonts change how the text wraps: measure again once they are in
  const [fonts, setFonts] = useState(0);
  // The level belongs to one signature (content, room, fonts): a new one starts from 0
  const sig = `${key}|${size}|${fonts}`;
  const [st, setSt] = useState<{ sig: string; level: number }>({ sig, level: 0 });
  const level = st.sig === sig ? st.level : 0;
  // Measuring the DOM after layout and stepping once per frame is the point of this effect
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const over = [el, ...also.map((r) => r.current)].some((e) => !!e && e.scrollHeight > e.clientHeight + 1);
    if (over && level < max) setSt({ sig, level: level + 1 });
    else if (st.sig !== sig) setSt({ sig, level });
    // `also` is a stable list of refs from the caller (read through .current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, level, max, sig, st.sig]);
  // `watchChildren`: the content can grow on its own after the fit settled (the order catalogue's
  // cards once their forecasts arrive) without the box changing size or the key changing. Its
  // children are watched and an overflow then steps the level up, never down (they also change
  // size with the level, so a reset there would loop; the key and the room reset it)
  const sigRef = useRef(sig);
  sigRef.current = sig;
  useEffect(() => {
    const el = ref.current;
    if (!watchChildren || !el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (el.scrollHeight <= el.clientHeight + 1) return;
      setSt((s) => (s.sig === sigRef.current && s.level < max ? { sig: s.sig, level: s.level + 1 } : s));
    });
    for (const c of el.children) ro.observe(c);
    return () => ro.disconnect();
  }, [ref, key, max, watchChildren]);
  useEffect(() => {
    const f = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!f) return;
    let live = true;
    const bump = () => live && setFonts((n) => n + 1);
    void f.ready.then(bump);
    f.addEventListener?.('loadingdone', bump);
    return () => {
      live = false;
      f.removeEventListener?.('loadingdone', bump);
    };
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // With `also`, the column's other children (the Map List) can grow after the fit has settled
    // (their rows arrive later) without the column changing size: their heights count as room too,
    // or the fit stops one step short and the List runs off the screen (visual review, 3440 Map
    // month 4). The stepped elements themselves are left out: they change with the level.
    const stepped = also.map((r) => r.current);
    const others = stepped.length ? [...el.children].filter((c) => !stepped.includes(c as HTMLElement)) : [];
    const box = roomFromParent && el.parentElement ? el.parentElement : el;
    const ro = new ResizeObserver(() => setSize(`${box.clientHeight}x${box.clientWidth}|${others.map((c) => Math.round(c.getBoundingClientRect().height)).join(',')}`));
    ro.observe(box);
    for (const c of others) ro.observe(c);
    return () => ro.disconnect();
    // `key` re-attaches the observer when the content changes: the element can mount after the
    // hook (Map mode renders its column only while on), and the observer must follow it. `also` is a
    // stable list of refs from the caller (read through .current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, key]);
  return level;
}

export function useFitPlan(ref: RefObject<HTMLElement | null>, key: string): PlanFit {
  const [shown, setShown] = useState<PlanSection | null>(null);
  const level = useFitLevel(ref, `${key}|${shown}`, 4);
  const folded = (s: PlanSection) => {
    if (shown) return s !== shown;
    if (s === 'skipped') return level >= 1;
    if (s === 'decided') return level >= 3;
    return level >= 4;
  };
  return { level, shown, show: setShown, folded, compact: level >= 2 || !!shown, tight: !!shown && level >= 1 };
}
