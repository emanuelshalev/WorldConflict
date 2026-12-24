import { type JSX, useEffect, useRef, useState } from 'react';
import { useModalFocus } from '../../lib/useModalFocus';
import { countryName, useGameStore } from '../../store/gameStore';
import { type MonthStep, agendaItems, currentItem, monthSteps } from '../../lib/agenda';
import { Chart } from './Chart';
import { monthSubject, sceneLayers } from './scene';
import { setFiguresOpen, setPreview, useFiguresOpen, usePreview } from './preview';
import type { ChartChip } from './types';

/**
 * The decision scene's chart (B2, the map-first look): the month's subject, and the marks and
 * forecast chips of every card's answer, built from the store. Each card draws its answer: the
 * default dashed ("If you leave it"), the player's pick solid, the answer under the pointer as a
 * preview. The card on screen shows all its chips; the others show theirs once picked, on a wide
 * screen. B3's desk grid places it full-bleed under the scene panel ([data-map-panel="left"]) and
 * the plan ([data-map-panel="right"]); the camera fits the free area between them.
 */

function useSmall(): boolean {
  const q = '(max-width: 700px), (max-height: 560px)';
  const [small, setSmall] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return;
    const on = () => setSmall(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return small;
}

/** All the figures before Execute: every chip of the month's answers, the ones folded included. */
function FiguresSheet({ chips, steps, onClose }: { chips: ChartChip[]; steps: MonthStep[]; onClose: () => void }) {
  // A layer over the scene (useModalFocus): Tab stays in it and the rest is inert while it is open
  const layer = useModalFocus<HTMLDivElement>(true);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      back?.focus?.();
    };
  }, [onClose]);
  return (
    <div ref={layer} className="v5 chart-figs v5-paper" role="dialog" aria-modal="false" aria-labelledby="chart-figs-h">
      <button ref={close} type="button" className="v5-btn chart-figs-x" onClick={onClose}>
        Close
      </button>
      <h2 id="chart-figs-h">All the figures</h2>
      <p>What each answer is expected to do, before the month runs. Figures are forecasts, so each says about.</p>
      {steps.map((s) => {
        const mine = chips.filter((c) => c.step === s.n);
        if (!mine.length) return null;
        return (
          <section key={s.n}>
            <h3>
              <span className="v5-sn">{s.n}</span> {s.name}
            </h3>
            <ul>
              {mine.map((c) => (
                <li key={c.id} className={c.tone}>
                  {c.text}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function SceneChart({ fly = true }: { fly?: boolean }): JSX.Element | null {
  // Re-render on what the marks read; the items themselves come from the whole state
  useGameStore((s) => s.worldState);
  useGameStore((s) => s.decisionChoices);
  useGameStore((s) => s.reviewed);
  useGameStore((s) => s.pendingActions);
  useGameStore((s) => s.advice);
  useGameStore((s) => s.agendaKey);
  const preview = usePreview();
  const figures = useFiguresOpen();
  const small = useSmall();
  const state = useGameStore.getState();
  const items = agendaItems(state);
  const { steps } = monthSteps(items, state);
  const cur = currentItem(items, state.agendaKey);
  const subject = monthSubject(steps, state);
  // Leaving the desk clears a preview left behind
  useEffect(() => () => setPreview(null), []);
  if (!subject) return null;
  const { marks, chips } = sceneLayers(steps, cur, state, preview, small);
  const all = sceneLayers(steps, cur, state, null, false).chips;
  const names = subject.countries.filter((c) => c !== subject.home).map(countryName);
  return (
    <>
      <Chart
        subject={subject}
        phase="plan"
        marks={marks}
        chips={chips}
        fly={fly}
        onFigures={() => setFiguresOpen(true)}
        label={`Chart of ${names.join(', ') || countryName(subject.home)}, with the marks of your answers: dashed if you leave it, solid your pick`}
      />
      {figures && <FiguresSheet chips={all} steps={steps} onClose={() => setFiguresOpen(false)} />}
    </>
  );
}

export default SceneChart;
