import { Suspense, lazy } from 'react';
import { useGameStore } from '../../store/gameStore';
import { type AgendaItem, agendaItems, currentItem, mapSubject } from '../../lib/agenda';
import type { ChartSubject } from '../chart/types';

// The chart is its own chunk (the bundle-split guard): the frame paints first, the chart joins it
const Chart = lazy(() => import('../chart/Chart'));

/** The month's subject for the chart's camera: until the scene's own chart (B2) takes this place. */
function stageSubject(item: AgendaItem | undefined, home: string, war: string[]): ChartSubject {
  const subj = mapSubject(item);
  const countries = item?.decision ? item.decision.affectedCountries : subj ? [subj] : [home];
  return { home, countries: countries.length ? countries : [home], war, pin: subj && item ? { at: { country: subj }, label: item.title } : undefined };
}

/** The chart on the frame's stage (the desk, the phone's band). */
export function StageChart({ className }: { className?: string } = {}) {
  const world = useGameStore((s) => s.worldState);
  const key = useGameStore((s) => s.agendaKey);
  useGameStore((s) => s.decisionChoices);
  if (!world) return null;
  const items = agendaItems();
  const cur = currentItem(items, key);
  const me = world.playerCountryId;
  const war = (world.wars ?? []).flatMap((w) => (w.attackerId === me ? [w.defenderId] : w.defenderId === me ? [w.attackerId] : []));
  const subject = stageSubject(cur, me, war);
  return (
    <Suspense fallback={null}>
      <Chart subject={subject} phase="plan" fly className={className} label={`The chart: ${cur?.title ?? 'your country'}`} />
    </Suspense>
  );
}

