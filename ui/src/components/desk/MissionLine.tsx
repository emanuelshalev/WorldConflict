import { IconTarget } from '@tabler/icons-react';
import { useGameStore } from '../../store/gameStore';
import { goalPunct, missionSentence } from '../../lib/goals';
import { MISSION_SENTENCE_ID } from '../../lib/month';
import { useLayout } from '../../lib/layout';
import '../../styles/month.css';

/**
 * Month 1: the one goal the player is judged on, in one plain sentence above the crisis (F-02-1).
 * Goal names are plain text, not pressable (design-agenda 0.8: no text links on the desk); the
 * Mission button in the state band opens what each goal needs.
 */
const NUM = ['no', 'one', 'both', 'all three', 'all four', 'all five', 'all six', 'all seven'];

export function MissionLine() {
  const world = useGameStore((s) => s.worldState);
  const setDrawer = useGameStore((s) => s.setDrawer);
  const L = useLayout();
  if (!world || world.turn !== 0) return null;
  // The phone and the short screen: the goal sentence's home is the pinned Mission button (the layout ruling 2.1)
  if (L.cls === 'P' || L.low) return null;
  const m = missionSentence({ objective: world.objective, maxTurns: world.maxTurns });
  const n = m.goals.length;
  const short = n > 1 ? `Your goal: ${NUM[n] ?? `all ${n}`} hold at month ${world.maxTurns}` : 'Your goal';
  return (
    <>
      {/* Folded (fit 1 and up): one line, See them opens the mission sheet; the sentence is its name */}
      <button type="button" className="mission-fold" onClick={() => setDrawer('objective')} aria-label={`${m.text} See them`} data-mission-fold="">
        <IconTarget size={16} className="goal-icon" aria-hidden />
        <span>{short}</span> <span className="mission-fold-see">· See them ›</span>
      </button>
    <p className="mission-line" id={MISSION_SENTENCE_ID} tabIndex={-1} data-mission-sentence="">
      <IconTarget size={18} className="goal-icon" aria-hidden />
      <span>
        <b className="mission-line-k">Your goal. </b>
        {m.lead}
        {m.goals.map((g, i) => {
          // The punctuation stays glued to its goal, so a comma never wraps onto a line of its own
          const { after, join } = goalPunct(i, m.goals.length);
          return (
            <span key={g.index}>
              <span className="mission-goal-unit">
                <b className="mission-goal">{g.text}</b>
                {after}
              </span>
              {join}
            </span>
          );
        })}
      </span>
    </p>
    </>
  );
}

