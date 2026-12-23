import { IconCheck, IconChevronDown, IconChevronLeft, IconChevronRight, IconChevronUp } from '@tabler/icons-react';
import { useGameStore } from '../../store/gameStore';
import { agendaItems, agendaProgress, currentItem, monthSteps, neighbours, openItem, stackLine, stackSentences } from '../../lib/agenda';
import { useLayout } from '../../lib/layout';
import { TERMS } from '../../lib/glossary';
import { PhoneThingLine } from './PhoneMonth';
import '../../styles/v5.css';
import '../game/strip.css';

/**
 * The month's strip (the map-first look, design review 4.6; layout.md 3.2): where you are as a
 * sentence, the month's steps by name with their numbers ("1 Tanker seized · 2 Your move · 3 Iran
 * calls"), the current one marked and done ones with a check and "done", the folded stack with its
 * count and cost ("Your ministers take 4 more · Free", the `.see-all` that opens the whole list),
 * its sentence when a minister's free answer hurts a goal, Back (k), Next (j) with the next
 * thing's title, and Check and execute. The frame (B3) places it in the bottom strip.
 */
export function MonthBar() {
  const world = useGameStore((s) => s.worldState);
  const gameOver = useGameStore((s) => s.gameOver);
  const review = useGameStore((s) => s.review);
  const focus = useGameStore((s) => s.focus);
  const deskMode = useGameStore((s) => s.deskMode);
  const listOpen = useGameStore((s) => s.listOpen);
  const agendaKey = useGameStore((s) => s.agendaKey);
  // Re-derive the agenda when the month's choices change
  useGameStore((s) => s.decisionChoices);
  useGameStore((s) => s.reviewed);
  useGameStore((s) => s.pendingActions);
  useGameStore((s) => s.skipped);
  useGameStore((s) => s.missionImpact);
  const L = useLayout();
  if (!world || gameOver) return null;
  if (L.cls === 'P') return <PhoneThingLine />;
  const state = useGameStore.getState();
  const items = agendaItems(state);
  const cur = currentItem(items, agendaKey);
  const { done, total, left } = agendaProgress(items);
  const { back, next } = neighbours(items, cur);
  const { steps, rest } = monthSteps(items, state);
  const at = cur ? items.findIndex((x) => x.key === cur.key) + 1 : 0;
  const detail = deskMode === 'desk' && (focus.kind === 'catalog' || focus.kind === 'order' || focus.kind === 'suggestions');
  const first = world.turn === 0;
  const goReview = () => useGameStore.setState({ review: true, deskMode: 'desk', listOpen: false, focus: { kind: 'mission' } });
  const title = review ? 'Check what will happen' : detail ? (focus.kind === 'catalog' ? 'All orders' : focus.kind === 'order' ? 'An order of this month' : 'Orders to consider') : cur ? `${at} of ${items.length}: ${cur.title}${cur.call ? ` · ${TERMS.yourCall.name}` : ''}` : 'A quiet month';
  const sub =
    first && L.short && !review
      ? `${done} of ${total} done. Choose or skip each, then check and execute.`
      : total
        ? `${done} done, ${left} to go`
        : 'Nothing to decide this month';
  const narrow = L.short || !L.planRail;
  const stack = stackLine(rest);
  const said = stackSentences(rest, state);
  return (
    <nav className="month-bar v5 v5-strip" data-region="bar" data-strip="" aria-label="This month">
      <p className="mb-where">
        <b>{title}</b>
        <span>{sub}</span>
      </p>
      {steps.length > 0 && (
        <ol className="mb-steps" aria-label="The month's steps">
          {steps.map((s) => {
            const here = !review && s.item.key === cur?.key;
            const ok = s.item.state === 'decided' || s.item.state === 'skipped';
            return (
              <li key={s.item.key}>
                <button type="button" className={`mb-step${here ? ' now' : ''}${ok ? ' is-done' : ''}`} aria-current={here ? 'step' : undefined} onClick={() => openItem(s.item.key)} data-step-key={s.item.key}>
                  <span className="v5-sn" aria-hidden>
                    {s.n}
                  </span>
                  <span className="mb-step-t">
                    {narrow ? s.short : s.name}
                    {s.name !== s.item.title && <span className="sr-only">: {s.item.title}</span>}
                  </span>
                  {ok && (
                    <span className="mb-step-ok">
                      <IconCheck size={14} aria-hidden /> done
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          <li>
            <button type="button" className={`mb-step mb-exec${review ? ' now' : ''}`} onClick={goReview} data-step="execute" aria-current={review ? 'step' : undefined}>
              <span className="mb-step-t">Execute</span>
            </button>
          </li>
        </ol>
      )}
      <button type="button" className="wc-btn mb-btn see-all" aria-expanded={listOpen} aria-controls="agenda-list" onClick={() => useGameStore.setState({ listOpen: !listOpen })} data-stack={rest.length}>
        {stack ? (
          <>
            <span className="v5-sn is-more" aria-hidden>
              +{rest.length}
            </span>{' '}
            {narrow ? `${rest.length} more · Free` : stack}
          </>
        ) : (
          `See all ${items.length}`
        )}{' '}
        {listOpen ? <IconChevronUp size={16} aria-hidden /> : <IconChevronDown size={16} aria-hidden />}
      </button>
      {said.length > 0 && (
        <p className="mb-stack-say" data-stack-say="">
          {said[0]}
          {said.length > 1 ? ` And ${said.length - 1} more in the list.` : ''}
        </p>
      )}
      <button type="button" className="wc-btn mb-btn" disabled={!back && !review && !detail} onClick={() => (review || detail ? openItem(cur?.key ?? '') : back && openItem(back.key))}>
        <IconChevronLeft size={16} aria-hidden /> Back <span className="v5-key">k</span>
      </button>
      {next && !review && (
        <button type="button" className="wc-btn mb-btn mb-next" onClick={() => openItem(next.key)} aria-label={`Next: ${next.title}`}>
          {L.planRail ? (
            <>
              Next: <span className="mb-next-t">{next.title}</span>
            </>
          ) : (
            'Next'
          )}{' '}
          <IconChevronRight size={16} aria-hidden /> <span className="v5-key">j</span>
        </button>
      )}
      {!review && (
        <button type="button" className="wc-btn mb-btn mb-check" onClick={goReview}>
          Check and execute <IconChevronRight size={16} aria-hidden />
        </button>
      )}
    </nav>
  );
}
