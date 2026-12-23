import { type JSX, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { countryName, useGameStore } from '../../store/gameStore';
import { featureId, loadWorld } from '../../scenes/worldGeo';
import { DUR, EASE, prefersReducedMotion } from '../../lib/motion';
import { type Box as WBox, boxesMeet, fit, kmPerPx, landShapes, midView, project, transform, viewBox } from './projection';
import { EMPTY_INSETS, cameraFor, freeRect, measureInsets } from './frame';
import { measure, type Box } from './chips';
import { placeIndex, placesOf } from './marks';
import { layoutOverlay } from './overlay';
import type { ChartChip, ChartInsets, ChartProps, LonLat } from './types';
import '../../styles/v5.css';
import './chart.css';

/**
 * The chart (architecture 11.1, the map-first look): one SVG drawn from ui/public/world.geojson on
 * every size, no WebGL. Its frame (the land with the subject outlined, the war hatched, a quiet
 * graticule, the compass, the legend with its scale, the event pin), the camera fitted to the free
 * area between the panels, the marks of each answer, and every label and chip through one
 * placement pass, with a counted "+n" for what does not fit.
 */

/** A capital for every country the payload knows (world state). */
function useCapitals(): Record<string, LonLat> {
  const countries = useGameStore((s) => s.worldState?.countries);
  return useMemo(() => {
    const out: Record<string, LonLat> = {};
    for (const c of countries ?? []) if (c.capital) out[c.id] = c.capital;
    return out;
  }, [countries]);
}

const WORLD_BOX: WBox = [0, 60, 1000, 420];

/** A country's name on the chart: the game's name, short when long ("UAE"). */
function chartName(f: GeoJSON.Feature, id: string): string {
  const game = countryName(id);
  const p = (f.properties ?? {}) as Record<string, unknown>;
  const n = game && game !== id ? game : String(p.NAME ?? id);
  return (n.length > 13 ? String(p.ABBREV ?? n).replace(/\./g, '') : n).toUpperCase();
}

/** Home figures grouped by step, for the Home inset. */
function byStep(chips: ChartChip[]): Array<[number, ChartChip[]]> {
  const m = new Map<number, ChartChip[]>();
  for (const c of chips) m.set(c.step ?? 0, [...(m.get(c.step ?? 0) ?? []), c]);
  return [...m.entries()].sort((a, b) => a[0] - b[0]);
}

export function Chart({ subject, phase, marks = [], chips = [], insets, fly, plate, onFigures, label, className }: ChartProps): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const camRef = useRef<SVGGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0, rem: 16 });
  const [measured, setMeasured] = useState<ChartInsets>(EMPTY_INSETS);
  const [geo, setGeo] = useState<GeoJSON.FeatureCollection | null>(null);
  const flown = useRef(false);
  const capitals = useCapitals();

  useEffect(() => {
    let live = true;
    loadWorld()
      .then((g) => live && setGeo(g))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  // The chart's size and the panels over it, again on every resize
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setSize((s) => (Math.abs(s.w - r.width) < 1 && Math.abs(s.h - r.height) < 1 && s.rem === rem ? s : { w: r.width, h: r.height, rem }));
      if (!insets) {
        const m = measureInsets(el);
        setMeasured((p) => (p.top === m.top && p.left === m.left && p.right === m.right && p.bottom === m.bottom ? p : m));
      }
    };
    read();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
    ro?.observe(el);
    window.addEventListener('resize', read);
    const t = window.setTimeout(read, 60);
    const t2 = window.setTimeout(read, 400);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', read);
      window.clearTimeout(t);
      window.clearTimeout(t2);
    };
  }, [insets]);

  const ins = insets ?? measured;
  const rect = freeRect(size.w, size.h, ins);
  const small = size.w <= 700 || size.h <= 560;
  const rem = size.rem;
  const fp = placesOf(subject.flashpoint);
  const places = useMemo(() => placeIndex(fp), [fp]);
  const { box, view } = cameraFor(subject, capitals, rect, small, fp?.frame);
  const shown = viewBox(view, { x: 0, y: 0, w: size.w || 1, h: size.h || 1 });
  const shapes = useMemo(() => (geo ? landShapes(geo, featureId) : []), [geo]);
  const war = new Set(subject.war);
  const subj = new Set(subject.countries);

  // The camera flies in from the world: 280 ms, once per load, transform only, skippable
  useEffect(() => {
    const g = camRef.current;
    if (!fly || flown.current || !g || !geo || !size.w || prefersReducedMotion() || !g.animate) return;
    flown.current = true;
    const from = fit(WORLD_BOX, rect, small ? 6 : 26);
    const a = g.animate([{ transform: transform(from) }, { transform: transform(midView(from, view, box)), offset: 0.55 }, { transform: transform(view) }], { duration: DUR.move, easing: EASE.out });
    const done = () => a.finish();
    window.addEventListener('pointerdown', done, { once: true, capture: true });
    window.addEventListener('keydown', done, { once: true, capture: true });
    a.onfinish = () => {
      window.removeEventListener('pointerdown', done, true);
      window.removeEventListener('keydown', done, true);
    };
  });

  // What sits on the chart before the labels: the legend, the compass, the Home inset
  const homeLL = capitals[subject.home];
  const homeOff = !homeLL || (() => {
    const p = project(homeLL);
    const s = [view.tx + p[0] * view.k, view.ty + p[1] * view.k];
    return s[0] < rect.x || s[0] > rect.x + rect.w || s[1] < rect.y || s[1] > rect.y + rect.h;
  })();
  const homeChips = chips.filter((c) => 'home' in c.at);
  const legend: Box = { x: rect.x + 12, y: rect.y + rect.h - 12 - (subject.war.length ? 5.6 : 4.4) * rem, w: 9.6 * rem, h: (subject.war.length ? 5.6 : 4.4) * rem };
  const compass: Box = { x: rect.x + rect.w - 52, y: rect.y + 22, w: 2.4 * rem, h: 2.4 * rem };
  let inset: Box | null = null;
  if (!small && homeOff && homeChips.length && rect.w >= 420) {
    const w = 15 * rem;
    let rows = 0;
    for (const [, cs] of byStep(homeChips)) {
      let line = 1.6 * rem;
      let n = 1;
      for (const c of cs) {
        const m = measure(c.text, 'chip', rem * 0.92, false);
        if (line + m.w > w - rem) {
          n++;
          line = 1.6 * rem;
        }
        line += m.w + 4;
      }
      rows += n;
    }
    inset = { x: rect.x + 12, y: rect.y + 12, w, h: 1.9 * rem + rows * 1.55 * rem };
  }
  const names = useMemo(() => {
    if (!geo) return [];
    const out: Array<{ id: string; text: string; at: LonLat; war?: boolean; rank: number }> = [];
    for (const f of geo.features) {
      const id = featureId(f);
      const p = (f.properties ?? {}) as Record<string, unknown>;
      if (typeof p.LABEL_X !== 'number' || typeof p.LABEL_Y !== 'number') continue;
      const rank = subj.has(id) ? 0 : Number(p.LABELRANK ?? 9);
      if (rank > 4 && id !== subject.home) continue;
      out.push({ id, text: chartName(f, id), at: [p.LABEL_X, p.LABEL_Y], war: war.has(id), rank });
    }
    return out.sort((a, b) => a.rank - b.rank).slice(0, 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, subject.countries.join(), subject.war.join(), subject.home]);

  const plateBox: Box | null = plate && phase === 'result' ? (() => { const w = Math.max(plate.title.length * 0.5 * (small ? 0.95 : 1.3), plate.kicker.length * 0.75 * 0.58) * rem + 1.4 * rem; return { x: rect.x + rect.w / 2 - w / 2, y: rect.y + (small ? 8 : 14), w, h: (small ? 2.1 : 2.6) * rem }; })() : null;
  const placeLabels = (fp?.places ?? []).filter((p) => p.role !== 'event').map((p) => ({ name: p.name, at: [p.lon, p.lat] as LonLat, sea: p.role === 'sea', small: p.small }));
  const pinLL = subject.pin ? ('place' in subject.pin.at ? places[subject.pin.at.place] : 'country' in subject.pin.at ? capitals[subject.pin.at.country] : homeLL) : undefined;
  const ov =
    size.w > 0
      ? layoutOverlay({
          subject,
          phase,
          marks,
          chips,
          view,
          free: rect,
          capitals,
          places,
          placeLabels,
          names,
          inset,
          obstacles: [...(small ? [] : [legend, compass]), ...(plateBox ? [plateBox] : [])],
          small,
          rem,
          ticks: !small,
          pin: pinLL && subject.pin ? { at: pinLL, text: subject.pin.label } : undefined,
        })
      : null;

  const centreLat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (box[1] + box[3] / 2)) / 1000))) * 180) / Math.PI;
  const barPx = 200 / kmPerPx(view, centreLat);
  const grat: JSX.Element[] = [];
  for (let lon = -180; lon <= 180; lon += 5) {
    const x = ((lon + 180) / 360) * 1000;
    if (x >= shown[0] - 10 && x <= shown[0] + shown[2] + 10) grat.push(<line key={`x${lon}`} className="gr" x1={x} y1={0} x2={x} y2={1000} />);
  }
  for (let lat = -80; lat <= 80; lat += 5) {
    const y = project([0, lat])[1];
    if (y >= shown[1] - 10 && y <= shown[1] + shown[3] + 10) grat.push(<line key={`y${lat}`} className="gr" x1={0} y1={y} x2={1000} y2={y} />);
  }
  const vb = `0 0 ${Math.max(1, size.w)} ${Math.max(1, size.h)}`;

  return (
    <div
      ref={ref}
      className={`v5 chart${small ? ' is-small' : ''}${className ? ` ${className}` : ''}`}
      data-chart={phase}
      data-chart-free={`${Math.round(rect.x)} ${Math.round(rect.y)} ${Math.round(rect.w)} ${Math.round(rect.h)}`}
    >
      <svg className="chart-land" role="img" aria-label={label} viewBox={vb}>
        <defs>
          <pattern id="v5-hatch" patternUnits="userSpaceOnUse" width="0.9" height="0.9" patternTransform="rotate(45)">
            <rect width="0.9" height="0.9" fill="rgba(224,72,60,.14)" />
            <line x1="0" y1="0" x2="0" y2="0.9" stroke="rgba(255,120,108,.7)" strokeWidth="0.2" />
          </pattern>
        </defs>
        <g ref={camRef} className="chart-cam" style={{ transform: transform(view) }}>
          <g className="chart-grat">{grat}</g>
          {shapes
            .filter((s) => boxesMeet(s.box, shown))
            .map((s) => (
              <path key={s.id} className={`c${war.has(s.id) ? ' war' : s.id === subject.home ? ' home' : subj.has(s.id) ? ' subj' : ''}`} d={s.d} />
            ))}
          {shapes
            .filter((s) => war.has(s.id) && boxesMeet(s.box, shown))
            .map((s) => (
              <path key={`h${s.id}`} className="hatch" d={s.d} />
            ))}
        </g>
      </svg>
      {ov && (
        <svg className="chart-ov" viewBox={vb} aria-hidden="true">
          {ov.marks.map((m) => (
            <g key={m.id} className={`mk ${m.style} ${m.tone} ${m.shape}`} data-mark={m.id} data-step={m.step}>
              {m.shape === 'pin' ? <circle className="ring" cx={m.to[0]} cy={m.to[1]} r={7} /> : <path className="ln" d={m.d} />}
              {m.shape === 'arc' && !m.edge && <path className="hit" d={`M${m.to[0] - 6} ${m.to[1] - 6}l12 12M${m.to[0] + 6} ${m.to[1] - 6}l-12 12`} />}
              {m.edge && m.shape !== 'pin' && <circle className="end" cx={m.to[0]} cy={m.to[1]} r={3.5} />}
              <g className="badge">
                <circle cx={m.badge[0]} cy={m.badge[1]} r={9} />
                <text x={m.badge[0]} y={m.badge[1] + 3.6} textAnchor="middle">
                  {m.step}
                </text>
              </g>
            </g>
          ))}
          {ov.dots.map((d) =>
            d.kind === 'pin' ? (
              <g key={d.id} className="chart-pin">
                <circle className="v5-pulse" cx={d.at[0]} cy={d.at[1]} r={9} />
                <circle className="dot" cx={d.at[0]} cy={d.at[1]} r={4.5} />
              </g>
            ) : (
              <circle key={d.id} className="city" cx={d.at[0]} cy={d.at[1]} r={3} />
            ),
          )}
        </svg>
      )}
      <div className="chart-frame" aria-hidden="true">
        {!small && (
          <svg className="chart-compass" viewBox="0 0 40 40" style={{ left: compass.x, top: compass.y }}>
            <circle cx="20" cy="20" r="17" fill="rgba(6,18,28,.7)" stroke="#4f7f9b" />
            <path d="M20 5 24 20 20 18 16 20Z" fill="#e8f0f4" />
            <path d="M20 35 24 20 20 22 16 20Z" fill="#4f7f9b" />
            <text x="20" y="13.5" textAnchor="middle" fontSize="5.5" fill="#061420" fontWeight="700">
              N
            </text>
          </svg>
        )}
        {!small && (
          <div className="chart-legend" style={{ left: legend.x, top: legend.y, width: legend.w, height: legend.h }}>
            <span className="key">
              <svg viewBox="0 0 34 10">
                <line x1="1" y1="5" x2="33" y2="5" className="k-pen" />
              </svg>
              If you leave it
            </span>
            <span className="key">
              <svg viewBox="0 0 34 10">
                <line x1="1" y1="5" x2="33" y2="5" className="k-mine" />
              </svg>
              Your pick
            </span>
            {subject.war.length > 0 && (
              <span className="key">
                <svg viewBox="0 0 34 10">
                  <rect x="1" y="1" width="32" height="8" className="k-war" />
                </svg>
                At war with you
              </span>
            )}
            <span className="scale">
              <i style={{ width: Math.max(12, Math.min(120, barPx)) }} />
              200 km
            </span>
          </div>
        )}
        {inset && ov && (
          <div className="chart-inset" style={{ left: inset.x, top: inset.y, width: inset.w, height: inset.h }} data-chart-inset="">
            <h3>Home · {countryName(subject.home)}</h3>
            <ul>
              {byStep(ov.homeChips).map(([step, cs]) => (
                <li key={step}>
                  {step > 0 && <span className="v5-sn">{step}</span>}
                  {cs.map((c) => (
                    <span key={c.id} className={`v5-chip${c.tone === 'flat' ? '' : ` ${c.tone}`}${c.style === 'pen' ? ' pen' : ''}`}>
                      {c.text}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </div>
        )}
        {ov?.labels.placed.map((p) => {
          const style = { left: p.x, top: p.y, width: p.w, height: p.h };
          if (p.kind === 'chip') {
            const c = chips.find((x) => `ch:${x.id}` === p.id);
            return (
              <span key={p.id} className={`lb v5-chip${c && c.tone !== 'flat' ? ` ${c.tone}` : ''}${c?.style === 'pen' ? ' pen' : ''}`} style={style} data-chip={c?.id}>
                {p.step !== undefined && <span className="v5-sn">{p.step}</span>}
                {p.text}
              </span>
            );
          }
          const m = p.id.startsWith('mk:') ? marks.find((x) => `mk:${x.id}` === p.id) : null;
          const cls = p.id === 'pin' ? 'mark red' : m ? `mark ${m.tone}${m.style === 'pen' ? ' pen' : ''}` : p.kind === 'name' && names.find((n) => `nm:${n.id}` === p.id)?.war ? 'name war' : p.kind;
          return (
            <span key={p.id} className={`lb ${cls}`} style={style}>
              {p.text}
            </span>
          );
        })}
        {plate && phase === 'result' && (
          <div className="chart-plate" style={{ left: rect.x + rect.w / 2, top: rect.y + (small ? 8 : 14) }}>
            <small>{plate.kicker}</small>
            {plate.title}
          </div>
        )}
      </div>
      {ov?.labels.more && (
        <button
          type="button"
          className="lb v5-chip more"
          style={{ left: ov.labels.more.x, top: ov.labels.more.y, width: ov.labels.more.w, height: ov.labels.more.h }}
          onClick={onFigures}
          aria-label={`${ov.labels.folded.length} more figures: All the figures`}
          data-chip-more={ov.labels.folded.length}
        >
          {ov.labels.more.text}
        </button>
      )}
    </div>
  );
}

export default Chart;
