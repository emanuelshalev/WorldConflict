import { type JSX, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '../../store/gameStore';
import { featureId, loadWorld } from '../../scenes/worldGeo';
import { DUR, EASE, prefersReducedMotion } from '../../lib/motion';
import { type Box, type View, boxesMeet, fit, kmPerPx, landShapes, midView, project, toScreen, transform, viewBox } from './projection';
import { EMPTY_INSETS, anchorLonLat, freeRect, measureInsets, subjectBox } from './frame';
import type { ChartInsets, ChartProps, LonLat } from './types';
import '../../styles/v5.css';
import './chart.css';

/**
 * The chart (architecture 11.1, the map-first look): one SVG drawn from ui/public/world.geojson on
 * every size, no WebGL. This is its frame: the land with the subject outlined, the war hatched, a
 * quiet graticule, the compass, the legend with its scale and the event pin, and the camera fitted
 * to the free area between the panels. The marks and the chips draw on the same camera.
 */

/** A capital or a label point for every country the payload knows (world state). */
function useCapitals(): Record<string, LonLat> {
  const countries = useGameStore((s) => s.worldState?.countries);
  return useMemo(() => {
    const out: Record<string, LonLat> = {};
    for (const c of countries ?? []) if (c.capital) out[c.id] = c.capital;
    return out;
  }, [countries]);
}

const WORLD_BOX: Box = [0, 60, 1000, 420];

export function Chart({ subject, phase, insets, fly, plate, label, className }: ChartProps): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const camRef = useRef<SVGGElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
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
      setSize((s) => (Math.abs(s.w - r.width) < 1 && Math.abs(s.h - r.height) < 1 ? s : { w: r.width, h: r.height }));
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
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', read);
      window.clearTimeout(t);
    };
  }, [insets]);

  const ins = insets ?? measured;
  const rect = freeRect(size.w, size.h, ins);
  const small = size.w <= 700 || size.h <= 560;
  const box = subjectBox(subject, capitals);
  const view: View = fit(box, rect, small ? 6 : 26);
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

  const pinAt = subject.pin ? anchorLonLat(subject.pin.at, subject, capitals) : null;
  const pin = pinAt ? toScreen(view, project(pinAt)) : null;
  const centreLat = (() => {
    const yMid = box[1] + box[3] / 2;
    return (Math.atan(Math.sinh(Math.PI * (1 - (2 * yMid) / 1000))) * 180) / Math.PI;
  })();
  const kmBar = 200;
  const barPx = kmBar / kmPerPx(view, centreLat);
  const grat: JSX.Element[] = [];
  for (let lon = -180; lon <= 180; lon += 5) {
    const x = ((lon + 180) / 360) * 1000;
    if (x >= shown[0] - 10 && x <= shown[0] + shown[2] + 10) grat.push(<line key={`x${lon}`} className="gr" x1={x} y1={0} x2={x} y2={1000} />);
  }
  for (let lat = -80; lat <= 80; lat += 5) {
    const y = project([0, lat])[1];
    if (y >= shown[1] - 10 && y <= shown[1] + shown[3] + 10) grat.push(<line key={`y${lat}`} className="gr" x1={0} y1={y} x2={1000} y2={y} />);
  }

  return (
    <div
      ref={ref}
      className={`v5 chart${small ? ' is-small' : ''}${className ? ` ${className}` : ''}`}
      data-chart={phase}
      data-chart-free={`${Math.round(rect.x)} ${Math.round(rect.y)} ${Math.round(rect.w)} ${Math.round(rect.h)}`}
    >
      <svg className="chart-land" role="img" aria-label={label} viewBox={`0 0 ${Math.max(1, size.w)} ${Math.max(1, size.h)}`}>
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
        {pin && (
          <g className="chart-pin">
            <circle className="v5-pulse" cx={pin[0]} cy={pin[1]} r={9} />
            <circle className="dot" cx={pin[0]} cy={pin[1]} r={4.5} />
          </g>
        )}
      </svg>
      <div className="chart-frame" aria-hidden="true">
        {!small && (
          <svg className="chart-compass" viewBox="0 0 40 40" style={{ left: rect.x + rect.w - 52, top: rect.y + 22 }}>
            <circle cx="20" cy="20" r="17" fill="rgba(6,18,28,.7)" stroke="#4f7f9b" />
            <path d="M20 5 24 20 20 18 16 20Z" fill="#e8f0f4" />
            <path d="M20 35 24 20 20 22 16 20Z" fill="#4f7f9b" />
            <text x="20" y="13.5" textAnchor="middle" fontSize="5.5" fill="#061420" fontWeight="700">
              N
            </text>
          </svg>
        )}
        {!small && (
          <div className="chart-legend" style={{ left: rect.x + 12, bottom: size.h - (rect.y + rect.h) + 12 }}>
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
              <i style={{ width: Math.max(12, Math.min(160, barPx)) }} />
              {kmBar} km
            </span>
          </div>
        )}
        {pin && subject.pin && (
          <div className="chart-callout" style={{ left: Math.min(pin[0] + (small ? 18 : 40), rect.x + rect.w - (small ? 120 : 220)), top: Math.min(pin[1] + (small ? 26 : 56), rect.y + rect.h - 30) }}>
            {subject.pin.kicker && <span className="k">{subject.pin.kicker}</span>}
            <b>{subject.pin.label}</b>
          </div>
        )}
        {plate && phase === 'result' && (
          <div className="chart-plate" style={{ left: rect.x + rect.w / 2, top: rect.y + (small ? 8 : 14) }}>
            <small>{plate.kicker}</small>
            {plate.title}
          </div>
        )}
      </div>
    </div>
  );
}

export default Chart;
