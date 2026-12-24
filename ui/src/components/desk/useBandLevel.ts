import { useLayoutEffect, useState } from 'react';
import { useGameStore } from '../../store/gameStore';

/**
 * When the answers do not fit above the phone's bottom bar, the picture band gives way first
 * (layout.md 4.2: step 1, 186 px to 112 px; step 2, the cards fold; step 3, the band goes and the
 * scene's own picture heads it). A level holds for its scene until the next one, so the band never
 * flickers between heights; it only steps up.
 *
 * The first view is the page at scroll 0: the answers' bottom there against the bar's top. It is
 * measured where the layout reports it: a ResizeObserver on the body, the band and the bar (its first
 * report comes after layout and before paint, and again whenever the scene grows, as when Background
 * opens, or the band shrinks with a step), once more when late content has come in, and on a smaller
 * window (a phone turned, a window made shorter).
 */
export function useBandLevel(on: boolean): number {
  const agendaKey = useGameStore((s) => s.agendaKey);
  const [st, setSt] = useState<{ key: string | null; level: number }>({ key: null, level: 0 });
  const level = on && st.key === agendaKey ? st.level : 0;
  useLayoutEffect(() => {
    if (!on || level >= 3) return;
    const step = () => {
      const ans = document.querySelector('.ph-body [data-region="answers"]');
      const bar = document.querySelector('.ph-bottom');
      const sc = document.querySelector('.game')?.scrollTop ?? 0;
      if (ans && bar && ans.getBoundingClientRect().bottom + sc > bar.getBoundingClientRect().top + 1) setSt({ key: agendaKey, level: level + 1 });
    };
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(step);
    for (const el of document.querySelectorAll('.ph-body, .ph-chart, .ph-bottom')) ro?.observe(el);
    const late = window.setTimeout(step, 150);
    window.addEventListener('resize', step);
    return () => {
      ro?.disconnect();
      window.clearTimeout(late);
      window.removeEventListener('resize', step);
    };
  }, [on, level, agendaKey]);
  return level;
}
