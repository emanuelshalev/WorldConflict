import { type MouseEvent as ReactMouseEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useModalFocus } from '../../lib/useModalFocus';
import { createPortal } from 'react-dom';
import { type HowMuchBox, freeOfChart, howMuchBox } from './howMuch';

/**
 * One answer of a scene in the map-first look (B2, the prototype's answer card): its number as a
 * key cap, its label, the goals it helps and hurts, who recommends it, its cost seal ("◆ 2", "Free"
 * or "+◆ 1"), and in its foot "If you leave it" on the default and "How much?" with its figures.
 * The whole card is one button (`button.opt`, a direct child of `.opts`, as the guards read it);
 * "How much?" is its own button right after it, drawn inside the card's foot.
 */

/** The cost seal: what an answer does to political capital, in its own words. */
export function Seal({ pc }: { pc: number }) {
  if (!pc) return <span className="v5-seal free ans-seal">Free</span>;
  return (
    <span className="v5-seal ans-seal" data-seal-target="">
      {pc > 0 ? '+' : ''}◆ {Math.abs(pc)}
      <span className="sr-only"> {pc > 0 ? 'capital back' : 'capital'}</span>
    </span>
  );
}

export interface AnswerProps {
  /** The answer's number (1, 2, 3): its key cap. */
  n: number;
  id: string;
  label: string;
  /** Hidden words kept on the label for readers and checks ("costs ◆ 2 (◆ 1 more than leaving it)"). */
  hidden?: string;
  /** Hidden words before the label ("Order: "). */
  lead?: string;
  /** The capital it moves: negative spends, positive gives back. */
  pc: number;
  rec?: string;
  fx: ReactNode;
  fxTone?: 'help' | 'risk';
  more?: string;
  chosen?: boolean;
  /** The answer the month gets if the player leaves the card. */
  leave?: boolean;
  disabled?: string;
  note?: string;
  face?: string;
  aria?: string;
  /** What choosing it adds to what the month already spends, for the band and the checks. */
  adds?: number;
  /** What the band's capital would read after choosing it (B3's leavesIf); none when it changes nothing. */
  leaves?: number | null;
  onChoose: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  /** The pointer or the focus is on it (the chart previews its marks), or left it. */
  onPreview?: (on: boolean) => void;
}

/**
 * "Recommended by your Chief of Staff" with its words marked, so a small screen can say it as one
 * short line, "Recommended: Chief of Staff" (scene.css: "by your" hidden, the colon drawn), while the
 * text and the card's accessible name keep every word. Backed by two or more, the short line counts
 * them, "Recommended: 2 ministers" (shorter than one name, so it fits wherever those do), the names
 * kept in the accessible name and the tooltip (the ruling on the short line). Any other wording is
 * kept as it is.
 */
function RecLine({ rec }: { rec: string }) {
  const m = /^Recommended by (?:your )?(.+)$/.exec(rec);
  if (!m) return <>{rec}</>;
  const who = m[1].split(' and your ');
  return (
    <>
      <span className="rec-lead">Recommended</span>
      <span className="rec-by">{rec.startsWith('Recommended by your ') ? ' by your' : ' by'}</span>{' '}
      <span className="rec-names">
        {who.map((w, i) => (
          <span key={w}>
            {i > 0 && (
              <>
                {' and'}
                <span className="rec-by"> your</span>{' '}
              </>
            )}
            {w}
          </span>
        ))}
      </span>
      {who.length > 1 && <span className="rec-count">{who.length} ministers</span>}
    </>
  );
}

export function AnswerCard(p: AnswerProps) {
  const [rec, why] = p.rec ? [p.rec.split(': ')[0], p.rec.includes(': ') ? p.rec.split(': ').slice(1).join(': ') : ''] : ['', ''];
  const on = () => p.onPreview?.(true);
  const off = () => p.onPreview?.(false);
  return (
    <button
      type="button"
      className={`opt ans${p.chosen ? ' is-chosen' : ''}${p.leave ? ' is-leave' : ''}${p.fxTone ? ` fx-${p.fxTone}` : ''}`}
      onClick={p.onChoose}
      onPointerEnter={on}
      onPointerLeave={off}
      onFocus={on}
      onBlur={off}
      disabled={!!p.disabled}
      aria-pressed={p.chosen}
      aria-label={p.aria}
      data-answer={p.id}
      data-adds={p.adds}
      data-leaves={p.leaves == null ? undefined : p.leaves}
    >
      <kbd className="v5-key ans-key" aria-hidden>
        {p.n}
      </kbd>
      <span className="opt-body">
        <span className="opt-name">
          {p.lead && <span className="sr-only">{p.lead}</span>}
          {p.label}
          {p.hidden && <span className="sr-only">{p.hidden}</span>}
        </span>
        <span className="opt-fx">{p.fx}</span>
        {rec && (
          <span className="opt-rec" data-rec="" title={/ and (your )?/.test(rec) ? rec : undefined}>
            <RecLine rec={rec} />
            {why && <span className="rec-why">: {why}</span>}
          </span>
        )}
        {p.more && <span className="opt-more">{p.more}</span>}
        {p.disabled && <span className="opt-off">{p.disabled}</span>}
        {!p.disabled && p.note && (
          <span className="opt-off" role="status">
            {p.note}
          </span>
        )}
      </span>
      {/* The seal, and under it the card's stamp: no row of its own, so "How much?" sits beside the card */}
      <span className="ans-side">
        <Seal pc={p.pc} />
        <span className="ans-foot">
          {p.leave && !p.chosen && <span className="v5-stamp leave">If you leave it</span>}
          <span className={`face${p.chosen ? ' v5-stamp mine' : ''}`}>{p.chosen ? 'Your choice' : (p.face ?? 'Choose')}</span>
        </span>
      </span>
    </button>
  );
}

export interface FigureRow {
  id: string;
  text: string;
  tone: 'up' | 'dn' | 'flat';
}

/**
 * "How much?": the answer's figures, the same forecasts the chart's chips show. It opens over the
 * chart's free area, at most its width and never over the slip (howMuchBox), or inside the card
 * where the free area is too small. Escape, a press outside or the button again closes it, and the
 * focus goes back to the button.
 */
export function HowMuch({ label, rows, extra }: { label: string; rows: FigureRow[]; extra?: string }) {
  const [box, setBox] = useState<HowMuchBox | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const open = !!box;
  // A layer over the scene (useModalFocus): Tab stays in it and the rest is inert while it is open
  const pop = useRef<HTMLDivElement>(null);
  useModalFocus(open, { ref: pop, opener: btn });
  const place = () => {
    const b = btn.current?.closest('.opts')?.querySelectorAll('.opt');
    const card = [...(b ?? [])].find((el) => el.nextElementSibling === btn.current) ?? btn.current;
    const r = card?.getBoundingClientRect();
    if (!r) return;
    const avoid = [...document.querySelectorAll('[data-region="plan"], [data-map-panel="right"], [data-map-panel="left"]')]
      .map((e) => e.getBoundingClientRect())
      .filter((x) => x.width > 0 && x.height > 0)
      .map((x) => ({ x: x.left, y: x.top, w: x.width, h: x.height }));
    setBox(howMuchBox({ x: r.left, y: r.top, w: r.width, h: r.height }, freeOfChart(document.querySelector('[data-chart-free]')), avoid, { w: innerWidth, h: innerHeight }));
  };
  useLayoutEffect(() => {
    if (open) pop.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = (back: boolean) => {
      setBox(null);
      if (back) btn.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) close(false);
    };
    const onResize = () => close(false);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);
  if (!rows.length && !extra) return null;
  const body = (
    <div
      ref={pop}
      className={`v5 v5-paper ans-fig${box?.mode === 'inline' ? ' is-inline' : ''}`}
      role="dialog"
      aria-label={`How much: ${label}`}
      tabIndex={-1}
      data-how-much=""
      style={box?.mode === 'over' ? { left: box.x, top: box.y, width: box.w, maxHeight: box.maxH } : undefined}
    >
      <h4>{label}</h4>
      <p className="ans-fig-k">Before the month runs, each figure is a forecast.</p>
      <ul>
        {rows.map((r) => (
          <li key={r.id} className={r.tone}>
            {r.text}
          </li>
        ))}
      </ul>
      {extra && <p>{extra}</p>}
    </div>
  );
  return (
    <>
      <button ref={btn} type="button" className="v5-link ans-flip" aria-expanded={open} aria-haspopup="dialog" onClick={() => (open ? setBox(null) : place())} data-effect-sizes="">
        How much?
      </button>
      {box && (box.mode === 'over' ? createPortal(body, document.body) : body)}
    </>
  );
}
