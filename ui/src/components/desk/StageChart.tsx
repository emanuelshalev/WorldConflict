import { Suspense, lazy } from 'react';

// The scene's chart (B2's SceneChart: the subject, the marks and the chips of the month) on the
// frame's stage, as its own chunk (the bundle-split guard): the frame paints first, the chart joins it
const SceneChart = lazy(() => import('../chart/SceneChart'));

/** The chart on the frame's stage (the desk, the phone's band). */
export function StageChart({ fly = true }: { fly?: boolean } = {}) {
  return (
    <Suspense fallback={null}>
      <SceneChart fly={fly} />
    </Suspense>
  );
}
