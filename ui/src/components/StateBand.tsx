import { type RefObject, useEffect, useRef, useState } from 'react';
import { useModalFocus } from '../lib/useModalFocus';
import { IconTarget, IconListDetails, IconBook, IconDeviceFloppy, IconBroadcast, IconBroadcastOff, IconChevronDown, IconChevronUp, IconLayoutDashboard, IconMap2, IconMenu2, IconNews, IconSettings, IconUsers, IconWorld } from '@tabler/icons-react';
import { budgetStatus, capitalOutlook, goalsDue, goalsThatPay } from '../lib/budget';
import { CapitalSeal } from './game/CapitalSeal';
import { useGameStore, usePlayerCountry } from '../store/gameStore';
import { flag, monthLabel } from '../lib/format';
import { CAPITAL_LEFT, TERMS } from '../lib/glossary';
import { goalsLine, missionSummary } from '../lib/goals';
import { useLayout } from '../lib/layout';
import { agendaItems, currentItem, openCalls, stepAt } from '../lib/agenda';
import { SoundToggle } from './game/SoundToggle';
import { useScoreWhy } from '../lib/scoreWhy';
import { LearnChip } from './learn/LearnChip';
import '../styles/state-band.css';

/**
 * The state band (design-layout.md L-5, section 5): one dedicated band above everything, at every
 * size, never scrolling, never covered. It replaces the HUD and the goal line: who, the month and
 * the mission (one button) on line 1; this month's budgets and your country on line 2 (one line at
 * 3200 wide and up). Values are plain text; Explain and Mission are the controls, plus the Desk /
 * Map switch and the menu. Labels shorten by layout class, never by ellipsis. On phones it is one
 * line with "State ▾", which opens everything as a sheet.
 */

// The short labels of section 5, each followed by its value in the band (never a bare label)
const ORDERS = 'Orders'; // glossary-ok
const DEFENSE = 'Defense'; // glossary-ok

/** A value that flashes for 300 ms when it changes (the cost is seen where the budget is). */
function V({ v, className = '' }: { v: string | number; className?: string }) {
  return (
    <b key={String(v)} className={`num sb-v ${className}`.trim()}>
      {v}
    </b>
  );
}

function Delta({ v }: { v?: number }) {
  if (v === undefined || Math.abs(v) < 0.5) return null;
  return (
    <small className={v > 0 ? 'delta-up' : 'delta-down'} aria-label={`${v > 0 ? 'up' : 'down'} ${Math.abs(Math.round(v))} last month`}>
      {v > 0 ? '▲' : '▼'}
      {Math.abs(Math.round(v))}
    </small>
  );
}

/**
 * Political capital as a row of diamonds (iteration 5 layout.md 5.1): filled for what is left,
 * imprinted for what this month's choices already placed, hollow up to the cap. The figure beside
 * them carries the number; the diamonds never replace it. While a control with `data-leaves` has the
 * focus or the pointer, the diamonds it would take turn dashed (they stay counted as yours: nothing
 * is spent until you choose).
 */
function Diamonds({ left, bank, cap, preview }: { left: number; bank: number; cap: number; preview: number | null }) {
  const full = Math.max(0, Math.min(cap, left));
  const placed = Math.max(0, Math.min(cap, bank) - full);
  const dashedFrom = preview !== null && preview < full ? Math.max(0, preview) : full;
  return (
    <span className="sb-dia" aria-hidden>
      {Array.from({ length: cap }, (_, i) =>
        i < full ? (
          <CapitalSeal key={i} variant="full" size={16} className={i >= dashedFrom ? 'is-preview' : ''} />
        ) : i < full + placed ? (
          <CapitalSeal key={i} variant="imprint" size={16} />
        ) : (
          <CapitalSeal key={i} variant="next" size={16} />
        ),
      )}
    </span>
  );
}

/** The figure a focused or pointed control would leave (`data-leaves` on it or an ancestor), else null. */
function useCapitalPreview(): number | null {
  const [v, setV] = useState<number | null>(null);
  useEffect(() => {
    const read = (t: EventTarget | null) => {
      const el = t instanceof Element ? t.closest('[data-leaves]') : null;
      const n = el ? Number(el.getAttribute('data-leaves')) : Number.NaN;
      return Number.isFinite(n) ? n : null;
    };
    const on = (e: Event) => setV(read(e.target));
    const off = (e: Event) => {
      const to = (e as FocusEvent).relatedTarget ?? null;
      setV(read(to));
    };
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    document.addEventListener('pointerover', on);
    document.addEventListener('pointerout', off);
    return () => {
      document.removeEventListener('focusin', on);
      document.removeEventListener('focusout', off);
      document.removeEventListener('pointerover', on);
      document.removeEventListener('pointerout', off);
    };
  }, []);
  return v;
}

/** Escape closes an open panel and returns the focus to the control that opened it (layout guideline). */
function useEscapeReturn(open: boolean, close: () => void, opener: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      // A layer opened over the panel (the score's explanation from Your country) takes Escape first
      if (e.key !== 'Escape' || opener.current?.closest('[inert]')) return;
      e.preventDefault();
      e.stopPropagation();
      close();
      opener.current?.focus();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, close, opener]);
}

/**
 * The capital panel (layout.md 5.4, the month's rules on earned capital): one glance, one row each,
 * the figures from capitalOutlook, and how to get more: "Meet a goal: +1 (n goals still pay)", a goal
 * paying once it is still met two months after it was met (the goals due at Execute by name), and last
 * month's account from the engine's report (where the capital went, a goal's +1 by name).
 */
function CapitalPanel({ onClose, opener }: { onClose: () => void; opener: RefObject<HTMLElement | null> }) {
  // A panel over the game (useModalFocus): the focus in it, the rest inert, a press outside closes it
  const layer = useModalFocus<HTMLDivElement>(true, { opener, onDismiss: onClose });
  const world = useGameStore((s) => s.worldState);
  useGameStore((s) => s.objectiveStatus);
  const o = capitalOutlook();
  if (!world || !o) return null;
  const pay = goalsThatPay();
  const due = goalsDue();
  const named = (gs: Array<{ label: string; short?: string }>) => gs.map((g) => g.short ?? g.label).join(', ');
  // Last month's account from the engine's report: where the capital went, a goal's +1 by name
  const last = world.turn > 0 ? world.turnReport?.capital : undefined;
  return (
    <div ref={layer} className="sb-cap-panel" role="region" aria-label={`${TERMS.capital.name}: what you have, and how to get more`} id="sb-capital">
      <p className="sb-cap-def">
        Orders and some answers cost {TERMS.capital.name.toLowerCase()}. What you get if you leave a card is always free. You get +{o.income} each month, up to ◆ {o.cap}. Unspent capital carries over.
      </p>
      <table className="sb-cap-tab">
        <tbody>
          <tr>
            <td>You have</td>
            <td className="num">◆ {o.now}</td>
          </tr>
          <tr>
            <td>This month's choices spend</td>
            <td className="num">{o.spent > 0 ? `−${o.spent}` : o.spent < 0 ? `+${-o.spent}` : '0'}</td>
          </tr>
          <tr className="tot">
            <td>Left at Execute</td>
            <td className="num">◆ {o.left}</td>
          </tr>
          <tr>
            <td>Next month you get</td>
            <td className="num">+{o.income}</td>
          </tr>
          {due.length > 0 && (
            <tr data-capital-due="">
              <td>A goal still met at Execute: {named(due)}</td>
              <td className="num">+{due.length}</td>
            </tr>
          )}
          <tr>
            <td>The most you can hold (more is lost)</td>
            <td className="num">◆ {o.cap}</td>
          </tr>
        </tbody>
      </table>
      <div className="sb-cap-earn" data-capital-earn="">
        <b>
          Meet a goal: +1 ({pay.length} {pay.length === 1 ? 'goal still pays' : 'goals still pay'}).
        </b>{' '}
        Each goal of your mission pays ◆ 1 once, when you meet it and still meet it two months later: it comes with that month's income, up to ◆ {o.cap}.
        {pay.length > 0 && <span className="sb-cap-pays"> Goals that can still pay: {named(pay)}.</span>}
      </div>
      {last && (
        <p className="sb-cap-last" data-capital-last="">
          Last month: ◆ {last.start} at the start, {last.spent > 0 ? `◆ ${last.spent} spent` : 'nothing spent'}, +{last.income} income
          {last.earned.length > 0 ? `, +${last.earned.reduce((n, e) => n + e.amount, 0)} for ${last.earned.map((e) => e.label).join(', ')} still met` : ''}
          {last.lost > 0 ? `, ◆ ${last.lost} lost over ◆ ${o.cap}` : ''}: ◆ {last.end} now.
        </p>
      )}
      <button type="button" className="wc-btn small" onClick={onClose}>
        Close
      </button>
    </div>
  );
}

/** The phone's step button: "1 of 3" with its count, it opens the steps sheet (the list's counted summary). */
function StepButton() {
  const agendaKey = useGameStore((s) => s.agendaKey);
  const listOpen = useGameStore((s) => s.listOpen);
  const review = useGameStore((s) => s.review);
  useGameStore((s) => s.decisionChoices);
  useGameStore((s) => s.skipped);
  const items = agendaItems();
  const cur = currentItem(items, agendaKey);
  // One counter (D-129): the step's place in the engine's sequence, "1 of 3"
  const { at, of } = stepAt(items, cur);
  const open = openCalls(items.filter((x) => x.call)).length;
  return (
    <button type="button" className="wc-btn small see-all sb-step" aria-expanded={listOpen} onClick={() => useGameStore.setState({ listOpen: !listOpen })}>
      <IconListDetails size={16} aria-hidden /> {review ? `Review · ${of} steps` : at ? `${at} of ${of}` : `${of} steps`}
      <span className="sr-only">, see all {items.length}{open ? `, ${open} of your calls open` : ''}</span>
    </button>
  );
}

/**
 * The menu (design-agenda 0.12 D3: no icon-only buttons in the band): the learning level and the
 * mute stay in sight; Menu opens Cabinet, World, Chronicle, Codex, the news ticker, Settings and
 * Save and load as labelled buttons.
 */
function Menu({ phone = false }: { phone?: boolean }) {
  const setDrawer = useGameStore((s) => s.setDrawer);
  const openModal = useGameStore((s) => s.openModal);
  const usage = useGameStore((s) => s.aiTotalUsage);
  const tier = useGameStore((s) => s.llmSettings.tier);
  const provider = useGameStore((s) => s.llmSettings.provider);
  const showTicker = useGameStore((s) => s.showTicker);
  const setShowTicker = useGameStore((s) => s.setShowTicker);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const llmOn = provider !== 'builtin' && tier !== 'ALGORITHMIC';
  useEscapeReturn(open, () => setOpen(false), btn);
  const pop = useModalFocus<HTMLDivElement>(open && !phone, { opener: btn, onDismiss: () => setOpen(false) });
  const go = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  const items = (
    <>
      <button type="button" className="wc-btn ghost" onClick={go(() => setDrawer('cabinet'))}>
        <IconUsers size={16} aria-hidden /> Cabinet
      </button>
      <button type="button" className="wc-btn ghost" onClick={go(() => setDrawer('world'))}>
        <IconWorld size={16} aria-hidden /> World
      </button>
      <button type="button" className="wc-btn ghost" onClick={go(() => setDrawer('chronicle'))}>
        <IconNews size={16} aria-hidden /> Chronicle
      </button>
      <button type="button" className="wc-btn ghost" onClick={go(() => setDrawer('codex'))}>
        <IconBook size={16} aria-hidden /> Codex
      </button>
      <button type="button" className="wc-btn ghost" aria-pressed={showTicker} onClick={go(() => setShowTicker(!showTicker))} title="News ticker (N)">
        {showTicker ? <IconBroadcast size={16} aria-hidden /> : <IconBroadcastOff size={16} aria-hidden />} {showTicker ? 'Hide the news ticker' : 'Show the news ticker'}
      </button>
      {llmOn && (
        <button type="button" className="wc-btn ghost" onClick={go(() => openModal('settings'))}>
          AI {usage ? `${(usage.promptTokens + usage.completionTokens).toLocaleString()} tokens` : 'on'}
          {usage?.costUsd !== null && usage?.costUsd !== undefined ? ` · $${usage.costUsd.toFixed(3)}` : ''}
        </button>
      )}
      <button type="button" className="wc-btn ghost" onClick={go(() => openModal('settings'))}>
        <IconSettings size={16} aria-hidden /> Settings
      </button>
      <button type="button" className="wc-btn ghost" onClick={go(() => openModal('saveLoad'))}>
        <IconDeviceFloppy size={16} aria-hidden /> Save and load
      </button>
    </>
  );
  if (phone) return <div className="sb-menu is-phone">{items}</div>;
  return (
    <div className="sb-menu">
      <LearnChip />
      <SoundToggle className="hud-sound" />
      <button type="button" className="wc-btn small sb-menu-btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)} ref={btn}>
        <IconMenu2 size={16} aria-hidden /> Menu
      </button>
      {open && (
        <div ref={pop} className="sb-menu-pop" role="menu" aria-label="Menu">
          {items}
        </div>
      )}
    </div>
  );
}

export function ModeSwitch() {
  const deskMode = useGameStore((s) => s.deskMode);
  const setDeskMode = useGameStore((s) => s.setDeskMode);
  return (
    <div className="seg mode-seg" role="tablist" aria-label="Map or desk (M)">
      <button type="button" role="tab" aria-selected={deskMode === 'desk'} className={deskMode === 'desk' ? 'on' : ''} onClick={() => setDeskMode('desk')} title="Decide this month (M)" data-desk-switch="">
        <IconLayoutDashboard size={15} aria-hidden /> <span>Desk</span>
      </button>
      <button type="button" role="tab" aria-selected={deskMode === 'map'} className={deskMode === 'map' ? 'on' : ''} onClick={() => setDeskMode('map')} title="Investigate the world (M)">
        <IconMap2 size={15} aria-hidden /> <span>Map</span>
      </button>
    </div>
  );
}

export function StateBand() {
  const world = useGameStore((s) => s.worldState);
  const status = useGameStore((s) => s.objectiveStatus);
  const setDrawer = useGameStore((s) => s.setDrawer);
  const gameOver = useGameStore((s) => s.gameOver);
  const deskShown = useGameStore((s) => s.deskShown);
  // Next month's refill as the engine computes it (payload `pcIncome`, politicalCapitalIncome)
  const income = useGameStore((s) => s.pcIncome);
  const me = usePlayerCountry();
  const L = useLayout();
  const [explain, setExplain] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const capRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLButtonElement>(null);
  const countryRef = useRef<HTMLButtonElement>(null);
  const preview = useCapitalPreview();
  useEscapeReturn(explain, () => setExplain(false), capRef);
  useEscapeReturn(sheet && !explain, () => setSheet(false), sheetRef);
  useEscapeReturn(countryOpen, () => setCountryOpen(false), countryRef);
  // The band's panels are layers over the game (useModalFocus); the capital panel holds its own
  const countryPop = useModalFocus<HTMLDivElement>(countryOpen, { opener: countryRef, onDismiss: () => setCountryOpen(false) });
  const stateSheet = useModalFocus<HTMLDivElement>(sheet && !explain, { opener: sheetRef, onDismiss: () => setSheet(false) });
  // The result card, the details and the paper open under the band (AC-L2: the state stays in view)
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const set = () => document.documentElement.style.setProperty('--band-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty('--band-h');
    };
  }, [L.cls, L.low]);
  // The budgets follow the month's choices
  useGameStore((s) => s.pendingActions);
  useGameStore((s) => s.decisionChoices);
  useGameStore((s) => s.reviewed);
  useGameStore((s) => s.skipped);
  useGameStore((s) => s.advice);
  if (!world || !me) return null;
  const b = budgetStatus();
  const cls = L.cls;
  const wide = cls === 'D' || cls === 'W' || cls === 'U';
  // 701 to 1599 wide: Meetings and Defense go into Your country's This month, so line 2 never wraps
  const narrowBand = cls === 'T' || cls === 'L';
  const month = Math.min(world.turn + 1, world.maxTurns);
  // The meeting and defense budgets join from month 2, or once the player asks for the whole month
  const from2 = world.turn >= 1 || deskShown;
  const pcLeft = b ? b.pc.left : world.politicalCapital;
  const pcCap = b?.pc.cap ?? 6;
  const d = world.turnReport?.deltas ?? {};
  const delta = (k: string) => (d[k] ? d[k].after - d[k].before : undefined);
  const tension = Math.round(world.globalTension);
  const tensionDelta = world.turnReport?.tension ? tension - world.turnReport.tension.before : undefined;
  const election = me.politicalSystem.nextElectionTurn;
  const toElection = election !== null && election >= world.turn && election - world.turn <= 12 ? election - world.turn : null;
  const goals = goalsLine(status) ?? missionSummary(status, world.turn, world.maxTurns);
  const title = world.objective?.title ?? 'Stay in power';
  const def = b ? Math.round(b.defense.share * 100) : 0;

  const monthText = cls === 'P' ? `Month ${month}` : cls === 'T' ? `Month ${month} of ${world.maxTurns}` : `Month ${month} of ${world.maxTurns} · ${monthLabel(world.date)}`;
  const electionText = toElection !== null ? `election in ${toElection === 0 ? 'days' : `${toElection} month${toElection === 1 ? '' : 's'}`}` : '';
  const who = cls === 'T' ? '' : wide ? `${me.leader.title} of ${/^(United|Philippines|Netherlands|Democratic|Republic|Czech)/.test(me.name) ? 'the ' : ''}${me.name}` : me.name;

  const bank = b?.pc.bank ?? world.politicalCapital;
  const leaves = preview !== null && preview !== pcLeft ? preview : null;
  // Iteration 5 (layout.md 5.1, 5.2): the resource you can see. One button: the label and the
  // figure (F-04-4: what is left after this month's choices), the diamonds, the income; it opens
  // the capital panel. On the one pinned line (phone, short screen) the label is read, not shown.
  const compactPc = cls === 'P' || L.low;
  const pc = (
    <button
      type="button"
      className="sb-s sb-pc sb-cap"
      // States as attributes, not classes: pointAt adds is-pointed to this element, and a className
      // that changed while the pointer previews an order would wipe it (RS-001-2)
      data-over={pcLeft < 0 ? '' : undefined}
      data-preview={leaves !== null ? '' : undefined}
      data-point="capital"
      aria-expanded={explain}
      aria-controls="sb-capital"
      onClick={() => setExplain((v) => !v)}
      ref={capRef}
    >
      {/* One inline run, so the page's text reads "Political capital left ◆ n of 6" on one line (F-00-1, F-04-4) */}
      <span className="sb-cap-txt">
        <span className={compactPc ? 'sr-only' : 'sb-cap-l'}>{CAPITAL_LEFT} </span>
        <V v={`◆ ${pcLeft} of ${pcCap}`} />
      </span>
      {leaves !== null && (
        <span className="sb-cap-to num" aria-label={`choosing this leaves ${leaves} of ${pcCap}`}>
          {' '}
          → {leaves}
        </span>
      )}
      {!compactPc && <Diamonds left={pcLeft} bank={bank} cap={pcCap} preview={leaves} />}
      {!compactPc && cls !== 'T' && <span className="sb-income">+{income} a month</span>}
    </button>
  );
  const orders = (
    <span className="sb-s" data-point="orders">
      {ORDERS} <V v={`${b?.orders.used ?? 0} of ${b?.orders.max ?? 6}`} />
    </span>
  );
  const meetings = from2 && (
    <span className="sb-s" data-point="meetings">
      {wide ? 'Meetings you take' : 'Meetings'} <V v={`${b?.inPerson.used ?? 0} of ${b?.inPerson.max ?? 3}`} />
    </span>
  );
  // D-84: how many of the month's calls are still open (they are the player's, never Choose all's)
  const callItems = agendaItems().filter((x) => x.call);
  const callsOpen = openCalls(callItems).length;
  const calls = callItems.length > 0 && (
    <span className={`sb-s sb-calls${callsOpen ? ' open' : ''}`} data-point="calls">
      {TERMS.yourCall.name}s <V v={`${callsOpen} open`} />
    </span>
  );
  const defense = from2 && (
    <span className={`sb-s${def > 100 ? ' over' : ''}`} data-point="defense">
      {wide ? TERMS.defense.name : DEFENSE} <V v={`${def}% used`} />
    </span>
  );
  const growth = (me.realGrowth ?? me.growthRate) * 100;
  const score = (
    <button type="button" className="wc-btn small sb-score" onClick={() => useScoreWhy.getState().show(true)} aria-label={`${TERMS.score.name} ${Math.round(world.score?.total ?? 100)}: why your score moved`}>
      {TERMS.score.name} <span className="num">{Math.round(world.score?.total ?? 100)}</span>
    </button>
  );
  // Every indicator stays one press away (QA1 S3-3): "Your country" opens the full set, the band
  // shows the ones section 5 lists for its width
  const all = (
    <div ref={countryPop} className="sb-country-pop" role="note" aria-label="Your country">
      {narrowBand && (meetings || defense) && (
        <>
          <span className="sb-pop-h">This month</span>
          {meetings}
          {defense}
        </>
      )}
      <span className="sb-s">
        {TERMS.approval.name} <V v={`${Math.round(me.approval)}%`} />
        <Delta v={delta('approval')} />
      </span>
      <span className="sb-s">
        {TERMS.stability.name} <V v={Math.round(me.stability)} />
        <Delta v={delta('stability')} />
      </span>
      <span className="sb-s">
        {TERMS.legitimacy.name} <V v={`${Math.round(me.legitimacy)}%`} />
        <Delta v={delta('legitimacy')} />
      </span>
      <span className="sb-s">
        {TERMS.economy.name} <V v={`${growth >= 0 ? '+' : ''}${growth.toFixed(1)}%`} />
      </span>
      <span className="sb-s">
        {TERMS.tension.name} <V v={tension} />
      </span>
      {!wide && score}
    </div>
  );
  const country = (
    <span className="sb-grp sb-country">
      <button type="button" className="wc-btn small sb-country-btn" aria-expanded={countryOpen} onClick={() => setCountryOpen((v) => !v)} ref={countryRef}>
        Your country {countryOpen ? <IconChevronUp size={14} aria-hidden /> : <IconChevronDown size={14} aria-hidden />}
      </button>
      {countryOpen && all}
      {cls !== 'T' && (
        <span className={`sb-s${me.approval < 30 ? ' over' : ''}`}>
          {TERMS.approval.name} <V v={`${Math.round(me.approval)}%`} />
          <Delta v={delta('approval')} />
        </span>
      )}
      {cls !== 'T' && (
        <span className={`sb-s${me.stability < 30 ? ' over' : ''}`}>
          {TERMS.stability.name} <V v={Math.round(me.stability)} />
          <Delta v={delta('stability')} />
        </span>
      )}
      <span className={`sb-s${tension >= 80 ? ' over' : ''}`}>
        {narrowBand ? 'Tension' : TERMS.tension.name} <V v={tension} />
        <Delta v={tensionDelta} />
      </span>
      {wide && score}
    </span>
  );
  const note = explain && <CapitalPanel onClose={() => setExplain(false)} opener={capRef} />;

  if (cls === 'P')
    return (
      <header className="state-band is-phone" data-region="state" ref={ref}>
        <div className="sb-line">
          {/* The counts wrap inside their own column, so the State button never runs off the
              screen (the line was 516 px wide at 390 with the calls count) */}
          <div className="sb-chips">
            <span className="sb-s">
              <V v={monthText} />
            </span>
            <span className="sb-s sb-pc" data-point="capital">
              <V v={`◆ ${pcLeft} of ${pcCap}`} />
            </span>
            {/* Orders and Your calls are in the State sheet; a screen reader still hears them here */}
            {!sheet && (
              <span className="sr-only">
                {orders} {calls}
              </span>
            )}
          </div>
          <button type="button" className="wc-btn small sb-more" aria-expanded={sheet} onClick={() => setSheet((v) => !v)} ref={sheetRef}>
            State {sheet ? <IconChevronUp size={14} aria-hidden /> : <IconChevronDown size={14} aria-hidden />}
          </button>
        </div>
        {/* Line 2: the Mission button (the goal sentence's home on the phone) and the step button,
            the list's counted summary that opens the steps sheet */}
        <div className="sb-line2">
          <button type="button" className="wc-btn small sb-mission sb-goal" onClick={() => setDrawer('objective')} aria-label={`Mission: ${title}. ${goals}. Open the mission sheet`} data-point="mission">
            <IconTarget size={16} aria-hidden /> {goals} ›
          </button>
          <StepButton />
        </div>
        {sheet && (
          <div ref={stateSheet} className="sb-sheet" role="region" aria-label="State">
            <p className="sb-sheet-who">
              {flag(me.id)} {me.leader.name}, {me.name} · {monthText} of {world.maxTurns} · {monthLabel(world.date)}
              {electionText ? ` · ${electionText}` : ''}
            </p>
            <button type="button" className="wc-btn sb-mission" onClick={() => setDrawer('objective')} data-point="mission">
              <span>
                Mission: <b>{title}</b> · {goals}
              </span>
              <span className="sb-open">Open ›</span>
            </button>
            <div className="sb-sheet-grid">
              {pc}
              {orders}
              {calls}
              {meetings}
              {defense}
              {country}
            </div>
            {note}
            {!gameOver && <ModeSwitch />}
            <Menu phone />
          </div>
        )}
      </header>
    );

  // The short screen (720x450, layout.md 4.3): one pinned line only, at most 12% of the height:
  // the month, capital, approval, the mission's count, the mode and the menu; the rest one press away
  if (L.low)
    return (
      <header className={`state-band is-low cls-${cls}`} data-region="state" ref={ref}>
        <div className="sb-line">
          <span className="sb-s sb-month">
            <V v={monthLabel(world.date)} />
          </span>
          {pc}
          <span className={`sb-s${me.approval < 30 ? ' over' : ''}`}>
            {TERMS.approval.name} <V v={`${Math.round(me.approval)}%`} />
          </span>
          <button type="button" className="wc-btn small sb-mission" onClick={() => setDrawer('objective')} aria-label={`Mission: ${title}. ${goals}. Open the mission sheet`} data-point="mission">
            <span>Mission · {goals}</span>
          </button>
          <span className="sb-right">
            {!gameOver && <ModeSwitch />}
            <Menu />
          </span>
        </div>
        {note}
      </header>
    );

  return (
    <header className={`state-band cls-${cls}`} data-region="state" ref={ref}>
      <div className="sb-l1">
        <span className="sb-who">
          <span aria-hidden>{flag(me.id)}</span> {who && <b>{who}</b>}
        </span>
        <span className="sb-month">
          <V v={monthText} />
          {electionText && <span className={me.approval < 45 ? 'sb-warn' : 'sb-elect'}> · {electionText}</span>}
        </span>
        <button type="button" className="wc-btn small sb-mission" onClick={() => setDrawer('objective')} aria-label={`Mission: ${title}. ${goals}. Open the mission sheet`} data-point="mission">
          {cls === 'T' ? (
            <span>Mission · {goals}</span>
          ) : (
            <span>
              Mission: <b>{title}</b> · {goals}
            </span>
          )}
          <span className="sb-open">Open ›</span>
        </button>
      </div>
      <div className="sb-l2">
        <span className="sb-grp sb-month-grp">
          {wide && cls !== 'U' && <span className="sb-lbl">This month</span>}
          {pc}
          {orders}
          {!narrowBand && meetings}
          {!narrowBand && defense}
          {calls}
        </span>
        <span className="sb-div" aria-hidden />
        {country}
      </div>
      <div className="sb-right">
        {!gameOver && <ModeSwitch />}
        <Menu />
      </div>
      {note}
    </header>
  );
}
