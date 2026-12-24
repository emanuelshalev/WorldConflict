import { useEffect, useId, useRef, useState } from 'react';
import { IconMessageCircle, IconSearch } from '@tabler/icons-react';
import { type CallCard, type DecisionOption, type Impact, type Meeting, MEETING_SLOTS, type MissionNote, type PendingDecision, approveProposal, countryName, crisisAnswer, monthView, orderKey, removeQueuedSlot, useGameStore, usePlayerCountry } from '../../store/gameStore';
import { type MonthBlock, type MonthView, answerBlock, capitalBlock } from '../../lib/availability';
import { ADVISOR_NAMES, monthLabel } from '../../lib/format';
import { PASS_TEXT, cabinetPick, crisisSelection, effectWords, goalName, isPassed, leaveAnswer, mayPass, meetingAdviser, meetingPick, meetingSelection, missionPick, missionTag, mixedLine, proposalEffects, splitLede } from '../../lib/month';
import { type AgendaItem, advisersLine, agendaItems, neighbours, openItem, callWhy, callSides, chooseAnswer, chooseMove, chooseSmall, costPhrase, currentItem, letPass, meetingTitle, ministerFor, setAside, skipItem, skipMeaning, undoPass, undoSetAside, unchooseMove } from '../../lib/agenda';
import { leavesIf } from '../../lib/budget';
import { TERMS } from '../../lib/glossary';
import { SceneFrame } from '../../scenes/SceneFrame';
import { type SceneKind, avoidRepeat, crisisMood, sceneForChoice, sceneForCrisis } from '../../scenes/kinds';
import { AnswerCard, type FigureRow, HowMuch } from '../game/Answer';
import { capitalBank, useBackground } from '../game/sceneState';
import { spendSeals } from '../game/SealFlight';
import { setPreview } from '../chart/preview';
import { chipsFor, tensionAnchor } from '../chart/marks';
import { chipName } from '../chart/scene';
import '../game/scene.css';
import { CoachBubble } from './Coach';
import { ExplainText } from '../learn/ExplainText';
import { SituationButton } from '../learn/SituationBriefing';
import { pcCost } from '../../lib/actions';
import { AdvisorList } from './AdvisorList';
import { MissionLine } from './MissionLine';
import { useLayout } from '../../lib/layout';
import { sound } from '../../lib/sound';
import '../../styles/month.css';

/**
 * The Thing (design-layout.md L-7, design-agenda.md 0.12): the current thing of the month. Its
 * columns follow its own width (container queries in styles/layout.css): the situation (scene,
 * goals in this call, how it got here), the answers (one button per answer with its Choose face,
 * the recommended one saying who recommends it and why, Skip as the last card with its
 * consequence, what your advisers say) and, when wide, the context (subject map, your goals in
 * this call, background). The same component serves the desk, the map card (`compact`) and phones.
 */

const KIND_SCENE: Record<Meeting['kind'], SceneKind> = { CALL: 'secure_line', STAFF: 'cabinet', VISIT: 'summit', PRESS: 'tv_interview' };
const KIND_KICKER: Record<Meeting['kind'], string> = { CALL: 'A call on the secure line', STAFF: 'A staff meeting', VISIT: 'A state visit', PRESS: 'An interview' };

/** The previous month's crisis scene, so the backdrop does not repeat (R7). */
function previousScene(): SceneKind | undefined {
  const d = useGameStore.getState().worldState?.turnReport?.decisions.find((x) => !x.kind || x.kind === 'CRISIS');
  return d ? sceneForCrisis(d.templateId, d.title) : undefined;
}

/** "Hold firm" from "Hold firm: the patrol stays" (goal and adviser rows). */
const shortLabel = (o: DecisionOption) => o.label.replace(/\s*[:(].*$/, '');

/** What a card says when the player cannot afford it (F-04-1): the order cards' words, on the card. */
const blockLine = (b: MonthBlock) => `${b.reason} ${b.fix ?? ''}`.trim();

/**
 * The fix beside an unaffordable card (F-04-1): remove the queued order that frees enough, the
 * same control as the order cards' NO_CAPITAL fix (OrderCard renderFix). Nothing when only waiting helps.
 */
function CapitalFix({ block, m }: { block: MonthBlock | null; m: MonthView }) {
  const slot = block?.slots?.[0];
  if (!block || slot === undefined) return null;
  return (
    <button type="button" className="wc-btn small" data-fix="" onClick={() => removeQueuedSlot(slot)}>
      Remove {m.queuedStaff[slot] ? 'a staff order' : m.queuedLabels[slot]} (frees ◆ {m.queuedCosts[slot]})
    </button>
  );
}

/** Skip: the last card of every answer list, same size and shape, with what it means (D5). */
function SkipCard({ item }: { item: AgendaItem }) {
  const sk = skipMeaning(item);
  // Set aside: skipped (Execute sends what leaving it sends) or let pass (no answer, no effect)
  const aside = item.state === 'skipped' ? setAside(item) : null;
  if (aside)
    return (
      <div className="skip-status" role="status">
        <p>
          <b>{aside.lead}</b> {aside.status}
        </p>
        <button type="button" className="wc-btn small" onClick={() => undoSetAside(item)}>
          Undo
        </button>
      </div>
    );
  return (
    <div className="skip-wrap">
      <p className="opt-or">Or, if you do not want to decide:</p>
      <button type="button" className="opt skipopt" onClick={() => skipItem(item)} data-skip="">
        <span className="opt-body">
          <span className="opt-name">{sk.label}</span>
          <span className="opt-fx">{sk.means}</span>
          <span className="opt-more opt-after">{sk.after}</span>
        </span>
        <span className="face">Skip</span>
      </button>
    </div>
  );
}

/**
 * The advisers named under an answer (its authored backers), except on an answer that breaks a
 * primary goal while another answer breaks none: no adviser backs such a card (D-72 extended,
 * src/core/advisors.ts crisisCall), so the desk does not say one does (design review C-2 note,
 * Water War India "Strike the camps").
 */
function shownBackers(o: DecisionOption, impacts: Record<string, Impact> | undefined): string[] {
  const breaks = (id: string) => (impacts?.[id]?.breaks.length ?? 0) > 0;
  if (impacts && breaks(o.id) && Object.keys(impacts).some((id) => !breaks(id))) return [];
  return o.backedBy.map((b) => ADVISOR_NAMES[b] ?? b);
}

/** The sheet's head (the prototype's title row): the scene's picture in its frame, the kicker and the title. */
function Hero({ scene, home, other, mood, kicker, title, hot, navy }: { scene: SceneKind; home?: string; other?: string; mood: 'good' | 'bad' | 'neutral'; kicker: React.ReactNode; title: string; hot?: boolean; navy?: boolean }) {
  return (
    <div className={`th-hero sc-head${hot ? ' is-crisis' : ''}`} data-point="move">
      <div className="sc-thumb" aria-hidden>
        <SceneFrame kind={scene} home={home} other={other} mood={mood} size="card" />
      </div>
      <div className="txt">
        <span className={`kick v5-kick${navy ? ' navy' : ''}`}>{kicker}</span>
        <h1 className="hero-title">{title}</h1>
      </div>
    </div>
  );
}

/** The figures "How much?" shows for an answer: the same forecasts as the chart's chips. */
function figures(o: Pick<DecisionOption, 'id' | 'label' | 'effects' | 'tensionDelta'>, home: string | undefined, flashpoint: string | null | undefined, countries: string[]): FigureRow[] {
  if (!home) return [];
  const ctx = { home, flashpoint: flashpoint ?? undefined, name: chipName, tensionAt: tensionAnchor(flashpoint ?? undefined, countries, home) };
  return chipsFor(o, 0, 'pen', ctx).map((c) => ({ id: c.id, text: c.text, tone: c.tone }));
}

/** The Background button, under the ask on every scene, in the same place (R-6). */
function BackgroundButton({ id, open, onToggle, extra }: { id: string; open: boolean; onToggle: () => void; extra?: React.ReactNode }) {
  return (
    <div className="sc-bgline">
      <button type="button" className="v5-link sc-bgbtn" aria-expanded={open} aria-controls={id} onClick={onToggle} data-background="">
        Background
      </button>
      {extra}
    </div>
  );
}

/** The panel's Next (data-next: the frame moves the focus here after a pick): the next thing by its title, else Check and execute. */
function SceneNext({ item }: { item: AgendaItem }) {
  const items = agendaItems();
  const { next } = neighbours(items, item);
  const phone = useLayout().cls === 'P';
  const go = () => {
    if (next) openItem(next.key);
    else {
      // The phone's Map mode is Desk mode's tree (the layout ruling 2.3): its review keeps the mode the player chose
      useGameStore.setState({ review: true, listOpen: false, focus: { kind: 'mission' }, ...(phone ? {} : { deskMode: 'desk' as const }) });
      (document.getElementById('plan-heading') as HTMLElement | null)?.focus?.();
    }
  };
  return (
    <div className="sc-nextrow">
      <button type="button" className="v5-btn brass sc-nextbtn" onClick={go} data-next="">
        {next ? `Next: ${next.title}` : 'Check and execute'} ›
      </button>
    </div>
  );
}

/**
 * "How it got here": the last months' entries about this subject (L-12). Entries never spread over
 * the height (Group Manager): taller screens show more of them, each with its month and kind, and
 * the box ends where they end; what does not fit is left out, never scrolled.
 */
function Story({ countries }: { countries: string[] }) {
  const timeline = useGameStore((s) => s.worldState?.timeline ?? []);
  const L = useLayout();
  const names = countries.map((c) => countryName(c)).filter(Boolean);
  const about = timeline.filter((t) => names.some((n) => t.description.includes(n)));
  const max = L.height >= 2000 ? 10 : L.tallPlus ? 7 : 4;
  const rows = (about.length >= 3 ? about : timeline).slice(-max);
  if (!rows.length) return null;
  return (
    <section className="th-story" aria-label="How it got here">
      <h3>How it got here</h3>
      <ol>
        {rows.map((t, i) => (
          <li key={`${t.turn}-${i}`}>
            <span className="when">
              {monthLabel(t.date)} · {t.category.toLowerCase().replace(/_/g, ' ')}
            </span>
            <span>{t.description}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** "Your goals in this call": which answers help or hurt each goal at stake (from missionImpact). */
function GoalsAtStake({ id, options, cls }: { id: string; options: DecisionOption[]; cls: string }) {
  const impacts = useGameStore((s) => s.missionImpact[id]);
  const status = useGameStore((s) => s.objectiveStatus);
  if (!impacts) return null;
  const rows = status
    .map((c, i) => {
      const helps = options.filter((o) => impacts[o.id]?.links?.some((l) => l.index === i && l.effect === 'helps')).map(shortLabel);
      const hurts = options.filter((o) => impacts[o.id]?.links?.some((l) => l.index === i && l.effect !== 'helps')).map(shortLabel);
      if (!helps.length && !hurts.length) return null;
      return { goal: goalName(c, c.label), text: [helps.length ? `${helps.join(', ')} helps` : '', hurts.length ? `${hurts.join(', ')} hurts` : ''].filter(Boolean).join('; ') };
    })
    .filter((r): r is { goal: string; text: string } => !!r);
  if (!rows.length) return null;
  return (
    <section className={`th-facts goals ${cls}`} aria-label="Your goals in this call">
      <h3>Your goals in this call</h3>
      {rows.map((r) => (
        <p key={r.goal} className="r">
          <span>{r.goal}</span>
          <span>{r.text}</span>
        </p>
      ))}
    </section>
  );
}

interface AdviserVoice {
  who: string[];
  said: string;
  label: string;
  optionId: string;
}

/**
 * The voices of "What your advisers say", from the same source as the answer cards' Recommended
 * lines, so an adviser never backs one answer on its card and another below (design review S2-3,
 * C-2): on a call, the engine's call cards (the advisers a card names speak for it, in the card's
 * own words); elsewhere the recommended answer's adviser and backers first, then the other answers'
 * shown backers (none on an answer that breaks a goal while another breaks none). Each adviser
 * speaks once; advisers for the same answer share one line.
 */
function adviserVoices(options: DecisionOption[], cards: CallCard[] | null, rec: DecisionOption | undefined, impacts: Record<string, Impact> | undefined, recBy?: string): AdviserVoice[] {
  const byAdviser = new Map<string, AdviserVoice>();
  const say = (who: string, v: Omit<AdviserVoice, 'who'>) => {
    if (!byAdviser.has(who)) byAdviser.set(who, { who: [who], ...v });
  };
  if (cards) {
    for (const c of cards) for (const who of c.advisers) say(who, { said: callWhy(c) || c.label, label: c.label.replace(/\s*[:(].*$/, ''), optionId: c.id });
  } else {
    const line = (o: DecisionOption) => ({ said: splitLede(o.description)[0], label: shortLabel(o), optionId: o.id });
    // The adviser the recommended card names speaks for it, even when its authored backers are hidden
    if (rec && recBy) say(recBy, line(rec));
    const ordered = rec ? [rec, ...options.filter((o) => o.id !== rec.id)] : options;
    for (const o of ordered) for (const who of shownBackers(o, impacts)) say(who, line(o));
  }
  const out: AdviserVoice[] = [];
  for (const [who, v] of byAdviser) {
    const same = out.find((x) => x.optionId === v.optionId);
    if (same) same.who.push(who);
    else out.push({ ...v, who: [who] });
  }
  return out;
}

/** "What your advisers say": each adviser's voice, so Recommended stays a view, not the answer. */
function Advisers({ voices, onAsk }: { voices: AdviserVoice[]; onAsk: () => void }) {
  return (
    <section className="th-facts advice" aria-label="What your advisers say" data-advisers="">
      <h3>What your advisers say</h3>
      {voices.slice(0, 3).map(({ who, said, label, optionId }) => (
        <p key={optionId} className="r" data-voice={who.join(',')} data-voice-option={optionId}>
          <span>
            <b>{who.join(' and ')}</b>: "{said}" ({label})
          </span>
        </p>
      ))}
      <button type="button" className="wc-btn small" onClick={onAsk}>
        <IconMessageCircle size={15} aria-hidden /> Ask your staff
      </button>
    </section>
  );
}

/** A crisis or a meeting: one question, every answer at once, Skip last. */
function DecisionThing({ item, compact }: { item: AgendaItem; compact: boolean }) {
  const d = (item.decision ?? item.meeting) as PendingDecision | Meeting;
  const meeting = item.meeting ?? null;
  const choices = useGameStore((s) => s.decisionChoices);
  const reviewed = useGameStore((s) => s.reviewed);
  const status = useGameStore((s) => s.objectiveStatus);
  const agenda = useGameStore((s) => s.worldState?.agenda ?? []);
  const difficulty = useGameStore((s) => s.worldState?.difficulty);
  const missionImpact = useGameStore((s) => s.missionImpact);
  const advice = useGameStore((s) => s.advice);
  const guide = useGameStore((s) => s.learn.level === 'guide');
  const turn = useGameStore((s) => s.worldState?.turn ?? 0);
  // The month the answer cards are priced against (F-04-1): re-read when an order comes or goes
  useGameStore((s) => s.pendingActions);
  const month = monthView();
  const me = usePlayerCountry();
  const home = me?.id;
  const other = meeting?.withCountry ?? d.affectedCountries.find((id) => id !== home);
  const options = meeting ? d.options.filter((o) => o.id !== meeting.defaultOptionId) : d.options;
  const sel = meeting ? meetingSelection(meeting, choices, reviewed) : crisisSelection(d as PendingDecision, choices, reviewed);
  // The recommended answer: on a crisis the one the desk starts on (what Execute sends until the
  // player chooses), else the cabinet's; a call has none of its own (D-85), its cards name advisers
  const rec = meeting ? meetingPick(meeting) : sel.kind === 'cabinet' && sel.option ? sel.option : cabinetPick(d);
  // "Your call" (D-84): the engine's cards name who recommends which answer (design review C-2)
  const call = item.call ? callSides(item) : null;
  const note = meeting ? undefined : advice?.missionNotes?.[d.id];
  const best = meeting ? undefined : advice?.missionNotes ? (note ? d.options.find((o) => o.id === note.optionId) : undefined) : missionPick(d);
  const bestText = note ? bestTagText(note) : undefined;
  const decided = !!reviewed[d.id] || (!!meeting && !!choices[d.id] && choices[d.id] !== meeting.defaultOptionId && item.state === 'decided');
  const chosenId = decided ? choices[d.id] : undefined;
  const attended = meeting ? agenda.filter((x) => x.id !== meeting.id && choices[x.id] && choices[x.id] !== x.defaultOptionId).length : 0;
  const full = !!meeting && attended >= MEETING_SLOTS && !chosenId;
  const lead = rec?.backedBy[0] ?? (meeting ? meetingAdviser(meeting) : 'CHIEF_OF_STAFF');
  const recBy = ADVISOR_NAMES[lead] ?? 'Chief of Staff';
  const [lede, rest] = splitLede(d.situation);
  const card = [lede, rest ?? '', ...options.map((o) => o.description)];
  // The picture follows the player's pick once there is one (the escort, the secure line), else the crisis's own
  const picked = chosenId ? d.options.find((o) => o.id === chosenId) : undefined;
  const scene = meeting ? KIND_SCENE[meeting.kind] : picked ? sceneForChoice(d.templateId, d.title, picked.label, { scene: (picked as { scene?: string }).scene, situation: d.situation }) : avoidRepeat(sceneForCrisis(d.templateId, d.title, d.situation), previousScene());
  const urgency = d.urgency === 'EXISTENTIAL' ? 'Existential crisis' : d.urgency === 'URGENT' ? 'Urgent crisis' : 'Crisis';
  // The kicker: the scene's kind and the country it is about (words.md 2)
  const kicker = (
    <>
      {call ? `${TERMS.yourCall.name} · ` : ''}
      {meeting ? KIND_KICKER[meeting.kind] : urgency}
      {other ? ` · ${countryName(other)}` : ''}
    </>
  );
  // The ask line (words.md 3): the engine's ask, else the situation's first sentence, whole; no
  // sentence on the scene is cut (R-4), Guide me included: the ask is short by rule
  const ask = ('ask' in d ? d.ask : undefined) ?? lede;
  const askId = useId();
  const bgId = `${askId}-bg`;
  const [bgOpen, toggleBg] = useBackground();
  const recTag = rec ? missionTag(missionImpact[d.id]?.[rec.id], status) : null;
  const disagree = !call && !meeting && rec && best && best.id !== rec.id && !decided && (advice?.missionNotes ? note?.switchFrom?.cabinetId === rec.id : recTag?.tone === 'risk');
  const consult = () => useGameStore.getState().consult(lead, `${d.title}: what do you advise, and what are the risks of each option?`);
  // "If you leave it" (design review 4.3, D-130): the answer the month gets when the player leaves
  // the card, its default (on a call the Chief of Staff's pick when they make the calls), kept apart
  // from "Recommended by"; none on a crisis let pass (Background's Let it pass)
  const st = useGameStore.getState();
  const world = st.worldState;
  const passed = !meeting && isPassed(st, d as PendingDecision);
  const leaveOpt = meeting || passed ? null : leaveAnswer(st, d as PendingDecision);
  // The engine accepts no answer only before the crisis's deadline month (D-132): then Background offers Let it pass
  const passable = !meeting && mayPass(world, d as PendingDecision);
  const flash = world?.flashpointId;
  return (
    <article className="thing v5 v5-scene v5-paper" data-thing={item.kind} aria-label={item.title}>
      <div className="th-sit" data-chart-caption="">
        {turn === 0 && !compact && <MissionLine />}
        <Hero scene={scene} home={home} other={other} mood={crisisMood(d.templateId) ?? (d.urgency === 'ROUTINE' ? 'neutral' : 'bad')} kicker={kicker} title={meeting ? meetingTitle(meeting) : d.title} hot={d.urgency !== 'ROUTINE' && !meeting} />
      </div>
      <div className="th-ans">
        <p className="ask" id={askId}>
          <ExplainText text={ask} card={card} block={0} info where={d.title} />
        </p>
        {/* Ask your staff is with the advisers' voices, after the answers (the reading budget, R-3) */}
        {/* Step 1 of the coach is a one-line pill at the end of Background's row: it costs the scene no
            height, and keeps its place once done (the layout ruling 1) */}
        <BackgroundButton id={bgId} open={bgOpen} onToggle={toggleBg} extra={!compact ? <CoachBubble step="move" place="pill" /> : undefined} />
        <div className="opts" data-region="answers" role="group" aria-labelledby={askId}>
          {options.map((o, i) => {
            const mt = missionTag(missionImpact[d.id]?.[o.id], status);
            const cc = call?.cards[o.id];
            // A war this answer starts is always named on its card (design review C-2)
            const all = effectWords(o);
            const war = all.find((w) => w.text === 'Starts a war');
            const words = (war ? [war, ...all.filter((w) => w !== war)] : all).slice(0, 2).map((w) => w.text);
            // The card's cost is what the answer does to political capital, its D-84 price included
            // (the price is charged by the engine and counted by the meters, lib/budget.ts)
            const price = meeting && o.id === meeting.defaultOptionId ? 0 : (advice?.prices?.[d.id]?.[o.id] ?? 0);
            const pc = (o.effects.pc ?? 0) - price;
            const isRec = !call && rec?.id === o.id;
            const bestLine = best?.id === o.id && bestText ? ` ${bestText.best}.` : '';
            // The help-and-hurt line names the goals (R-5); the map card is shorter (D5)
            const fx = compact ? (
              mt?.also ? (
                // A mixed answer on the short map card: one honest line for both sides (QA4-S2-4)
                <span className={`mt mt-${mt.tone}`} data-mt-mixed="" title={`${mt.text}. ${mt.also.text}.`}>
                  {mixedLine(mt)}.
                </span>
              ) : mt ? (
                <span className={`mt mt-${mt.tone}`}>{mt.text}.</span>
              ) : (
                <>{words[0] ?? 'No effect we can see'}.</>
              )
            ) : (
              <>
                {mt && <span className={`mt mt-${mt.tone}`} data-mt-main={mt.also ? '' : undefined}>{mt.text}{mt.more > 0 ? ` (+${mt.more} more)` : ''}. </span>}
                {mt?.also && <span className={`mt mt-${mt.also.tone}`} data-mt-also="">{mt.also.text}. </span>}
                {/* A card folded to fit keeps both sides of a mixed answer on one line (QA4-S2-4) */}
                {mt?.also && <span className={`mt mt-${mt.tone}`} data-mt-fold="" title={`${mt.text}. ${mt.also.text}.`}>{mixedLine(mt)}. </span>}
                <span className={mt ? 'fx-rest' : undefined}>
                  {words.join('. ')}
                  {words.length ? '.' : ''}
                  {bestLine}
                </span>
              </>
            );
            // On a call the card's advisers are the engine's (C-2); elsewhere the authored backers,
            // none on an answer that breaks a goal while another breaks none (RC-6)
            const backers = cc ? [] : shownBackers(o, missionImpact[d.id]);
            // The band already counts what this crisis does to capital now (the chosen answer, or
            // what leaving it does): what choosing this card changes there (DR-INT-2)
            const counted = meeting ? 0 : -((crisisAnswer(useGameStore.getState(), d as PendingDecision)?.effects.pc ?? 0) - (choices[d.id] ? (advice?.prices?.[d.id]?.[choices[d.id]] ?? 0) : 0));
            const delta = -pc - counted;
            // Name the answer the band counts (a routine crisis starts on the cabinet's, not the player's)
            const ref = choices[d.id] ? (d.options.find((x) => x.id === choices[d.id])?.label ?? 'the chosen answer') : 'leaving it';
            const against = !meeting && counted > 0 && choices[d.id] !== o.id ? (delta > 0 ? ` (◆ ${delta} more than ${ref})` : delta < 0 ? ` (◆ ${-delta} less than ${ref})` : ` (as much as ${ref})`) : '';
            // The seal shows the card's own cost; the words against the band stay for readers
            const costText = pc < 0 ? ` · costs ◆ ${-pc}${against}` : against ? ` · free${against}` : '';
            // F-04-1: an answer the player cannot afford says so on the card, before the press. A
            // meeting counts the answer already chosen there (the band holds its cost)
            const held = meeting && choices[d.id] && choices[d.id] !== o.id ? d.options.find((x) => x.id === choices[d.id]) : undefined;
            const heldCost = held ? -((held.effects.pc ?? 0) - (held.id !== meeting?.defaultOptionId ? (advice?.prices?.[d.id]?.[held.id] ?? 0) : 0)) : 0;
            const adds = meeting ? -pc - heldCost : delta;
            const short = chosenId === o.id || full ? null : answerBlock(adds, price, month);
            const more = [
              price ? `◆ ${price} of its cost is the price of the mission side.` : '',
              backers.length ? `Backed by the ${backers.join(' and the ')}.` : '',
              cc?.blocked && !short ? `${cc.blocked.reason} ${cc.blocked.fix}`.trim() : '',
            ]
              .filter(Boolean)
              .join(' ');
            // The tag names who recommends it (2 to 4 words); what they say is in their voices below
            const ccRec = cc && cc.advisers.length ? advisersLine(cc) : undefined;
            const rows = compact ? [] : figures(o, home, flash, d.affectedCountries);
            const choose = (e: React.MouseEvent<HTMLButtonElement>) => {
              const seal = e.currentTarget.querySelector('[data-seal-target]');
              chooseAnswer(item, o.id);
              sound.play('stamp');
              // What it adds to the month's spend flies from the band to the card's seal, with its sound
              if (adds > 0) void spendSeals(capitalBank(), seal, { count: Math.min(adds, 4), exact: false });
            };
            const cardEl = (
              <AnswerCard
                key={o.id}
                n={i + 1}
                id={o.id}
                label={o.label}
                hidden={costText}
                pc={pc}
                adds={adds}
                leaves={leavesIf({ decisionId: d.id, optionId: o.id })}
                rec={ccRec ?? (isRec ? `Recommended by your ${recBy}` : undefined)}
                fx={fx}
                fxTone={mt ? (mt.tone === 'risk' ? 'risk' : 'help') : undefined}
                more={!compact && more ? more : undefined}
                chosen={chosenId === o.id}
                leave={leaveOpt?.id === o.id}
                disabled={full ? 'Your calendar is full: skip another meeting to take this one.' : short ? blockLine(short) : undefined}
                face={short ? `Needs ◆ ${short.need?.need ?? ''}` : undefined}
                onChoose={choose}
                onPreview={(on) => setPreview(on ? { key: item.key, id: o.id } : null)}
                aria={`${o.label}${ccRec ? `, ${advisersLine(cc as CallCard).toLowerCase()}` : isRec ? `, recommended by your ${recBy}` : ''}${leaveOpt?.id === o.id ? ', if you leave it' : ''}${pc < 0 ? `, costs ◆ ${-pc}` : pc > 0 ? `, gives ◆ ${pc}` : ', free'}${mt ? `. ${mt.text}` : ''}${mt?.also ? `. ${mt.also.text}` : ''}${words.length ? `. ${words.join(', ')}` : ''}${short ? `. ${blockLine(short)}` : '. Choose'}`}
              />
            );
            const flip = rows.length ? <HowMuch key={`${o.id}-fig`} label={o.label} rows={rows} /> : null;
            return short?.slots?.length ? (
              <div key={o.id} className="opt-pair" data-short="">
                {cardEl}
                {flip}
                <CapitalFix block={short} m={month} />
              </div>
            ) : (
              [cardEl, flip]
            );
          })}
          <SkipCard item={item} />
        </div>
        {/* What Execute does with this crisis now, in the desk's one sentence (D-84 RC-1, D-85): the
            answer it will send, or, for a call with no answer, what leaving it does (lib/month leaveText) */}
        {!meeting && (
          <p className={`sel-badge sel-${sel.kind}`} data-sel={sel.kind} role="status" aria-label={`${d.title}: ${sel.text}`}>
            {sel.text}
          </p>
        )}
        {!compact && <SceneNext item={item} />}
        {call && guide && call.guide && (
          <p className="call-guide" data-call-guide="">
            <b>Chief of Staff:</b> {call.guide}
          </p>
        )}
        {disagree && rec && best && (
          <p className="move-disagree" role="note">
            Your cabinet backs <b>{rec.label}</b>, but it {(note?.switchFrom ? note.switchFrom.breaks : recTag?.text.startsWith('Breaks')) ? 'breaks' : 'hurts'} {note?.switchFrom?.goal ?? recTag?.text.replace(/^\w+: /, '')}.{' '}
            {note?.kind === 'tradeoff' || note?.kind === 'least' ? `${best.label} spares it, though it costs ${note.costs.join(' and ')}. ` : ''}
          </p>
        )}
        {difficulty === 'ANALYST' && !meeting && !compact && <p className="move-note">Easy: your cabinet never picks against your mission.</p>}
        {!compact && <Advisers voices={adviserVoices(options, call?.call ? call.call.cards.filter((c) => options.some((o) => o.id === c.id)) : null, rec, missionImpact[d.id], call ? undefined : recBy)} onAsk={consult} />}
        {bgOpen && (
          <section className="bg sc-bg" id={bgId} aria-label="Background">
            <h3>Background</h3>
            {rest ? <ExplainText as="p" text={rest} card={card} block={1} info where={d.title} /> : <p>{meeting ? `Your ${ministerFor(meeting)} can take it for you: ${costPhrase(meeting.options.find((o) => o.id === meeting.defaultOptionId)).toLowerCase()}.` : lede}</p>}
            {!compact && <GoalsAtStake id={d.id} options={options} cls="in-bg" />}
            {!compact && <Story countries={d.affectedCountries} />}
            {!meeting && <SituationButton blocks={[d.situation, ...options.map((o) => o.description)]} cardTitle={d.title} />}
            {/* Let it pass (D-132): no answer and no effect, a deliberate choice one tap away, offered
                only where the engine accepts no answer (before the crisis's deadline month) */}
            {passable &&
              (passed ? (
                <p className="sc-bg-pass" role="status" data-let-pass="on">
                  You let it pass: no answer, no effect.{' '}
                  <button type="button" className="v5-link" onClick={() => undoPass(item)}>
                    Answer it after all
                  </button>
                </p>
              ) : (
                <button type="button" className="wc-btn small sc-bg-pass" onClick={() => letPass(item)} data-let-pass="">
                  {PASS_TEXT}
                </button>
              ))}
            {/* Folded (fit 1 and up) the advisers' voices give way: Ask your staff is here then, one tap
                from the same place on every scene */}
            {!compact && (
              <button type="button" className="wc-btn small sc-bg-ask" onClick={consult}>
                <IconMessageCircle size={15} aria-hidden /> Ask your staff
              </button>
            )}
            {/* Where the scene folds (the phone, 720x450, fit 2 and 3) the cards have no How much? link:
                each answer's sizes are here, in the answers' order (the layout ruling 1) */}
            {!compact && (
              <section className="sc-bg-how" aria-label="How much?" data-how-much-bg="">
                <h4>How much?</h4>
                <p className="ans-fig-k">Before the month runs, each figure is a forecast.</p>
                {options.map((o) => {
                  const r = figures(o, home, flash, d.affectedCountries);
                  return r.length ? (
                    <div key={o.id} className="sc-bg-how-a">
                      <b>{o.label}</b>
                      <ul>
                        {r.map((x) => (
                          <li key={x.id} className={x.tone}>
                            {x.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null;
                })}
              </section>
            )}
          </section>
        )}
      </div>
    </article>
  );
}

/** The small meetings: the ministers take them all (recommended), or you take one yourself. */
function SmallMeetingsThing({ item }: { item: AgendaItem }) {
  const choices = useGameStore((s) => s.decisionChoices);
  const ms = item.meetings ?? [];
  const all = ms.length === 2 ? 'both' : `all ${ms.length}`;
  const attended = ms.find((m) => choices[m.id] && choices[m.id] !== m.defaultOptionId);
  const decided = item.state === 'decided';
  return (
    <article className="thing is-simple" data-thing="meetings" aria-label={item.title}>
      <div className="th-sit" data-chart-caption="">
        <div className="th-hero is-text">
          <div className="txt">
            <span className="kick">Small meetings: they need no decision from you</span>
            <h1 className="hero-title">{item.title}</h1>
            <p className="hero-quote">{ms.map(meetingTitle).join(', ')}. No goal is at stake in any of them.</p>
          </div>
        </div>
      </div>
      <div className="th-ans">
        <h2 className="ask">Choose one of {ms.length + 1} answers, or skip (last card).</h2>
        <div className="opts">
          <AnswerCard
            n={1}
            id="ministers"
            pc={0}
            label={`Your ministers take ${all}`}
            rec={`Recommended by your Chief of Staff: "None of these needs your decision; keep your calendar for the calls that matter."`}
            leave
            fx={ms.map((m) => `${meetingTitle(m)}: your ${ministerFor(m)}`).join('. ')}
            more="Free, no effect."
            chosen={decided && !attended}
            onChoose={() => chooseSmall(item)}
          />
          {ms.map((m, i) => {
            const o = meetingPick(m);
            return (
              <AnswerCard
                key={m.id}
                n={i + 2}
                id={m.id}
                pc={0}
                label={`Take ${meetingTitle(m)} yourself`}
                fx={o ? `You answer: ${o.label}. ${effectWords(o).slice(0, 2).map((w) => w.text).join('. ')}` : 'You take it yourself.'}
                more="Uses 1 of your 3 meetings. Your ministers take the rest."
                chosen={decided && attended?.id === m.id}
                onChoose={() => chooseSmall(item, m.id)}
              />
            );
          })}
          <SkipCard item={item} />
        </div>
      </div>
    </article>
  );
}

/** The tag words for the mission pick: alone, and when it is also the recommended answer. */
function bestTagText(note: MissionNote): { best: string; both: string } {
  // A note that names more than two goals (or runs long) no longer fits the tag on a card (RC-6, Water War India
  // at 1440: four lines, the first cut): the tag keeps the kind, the card's ribbon and the
  // disagreement line name the goals
  const long = note.kind !== 'best' && (note.helps.length + note.costs.length > 2 || note.text.length > 64);
  const text = long ? (note.kind === 'tradeoff' ? 'Best trade-off for your mission' : 'Least harm to your mission') : note.text;
  return {
    best: text,
    both: note.kind === 'best' ? 'Recommended · good for your mission' : `Recommended · ${long ? (note.kind === 'tradeoff' ? 'best trade-off' : 'least harm') : `${text.charAt(0).toLowerCase()}${text.slice(1)}`}`,
  };
}

/**
 * The mission move (D-84 R1 b, the prototype's "Your move"): the engine's move call. The goal it
 * serves in one line, the ask, and one card per adviser's order that pushes a goal (one to three,
 * never padded), each naming its adviser; Choose puts that order in the month as yours. Left alone
 * the month sends no order. All orders stays one press away. With the Chief of Staff making the
 * calls, their order starts as a proposal that Choose all approves.
 */
function MoveThing({ item }: { item: AgendaItem }) {
  const actions = useGameStore((s) => s.pendingActions);
  const status = useGameStore((s) => s.objectiveStatus);
  const guide = useGameStore((s) => s.learn.level === 'guide');
  const setFocus = useGameStore((s) => s.setFocus);
  const [refused, setRefused] = useState<Record<string, string>>({});
  const [bgOpen, toggleBg] = useBackground();
  const askId = useId();
  // The month the cards are priced against (F-04-1): answers and orders move the capital left
  useGameStore((s) => s.decisionChoices);
  const month = monthView();
  const me = usePlayerCountry();
  const mv = item.yourCall;
  if (!mv) return null;
  const cards = mv.cards.filter((c) => c.action).slice(0, 3);
  const stateOf = (c: CallCard) => (c.action ? actions.find((a) => orderKey(a) === orderKey(c.action as NonNullable<CallCard['action']>)) : undefined);
  // The goal the move serves: the first goal a card helps, with its figure and state in one line
  const goal = status.find((g) => cards.some((c) => c.helps.includes(g.label))) ?? status.find((g) => !g.met && !g.bonus);
  const goalFig = goal && goal.now != null && goal.need != null ? `${Math.round(goal.now)}${goal.unit === '%' ? '%' : ''}, needs ${Math.round(goal.need)}${goal.unit === '%' ? '%' : ''}` : '';
  return (
    <article className="thing is-simple v5 v5-scene v5-paper" data-thing="move" aria-label={item.title}>
      <div className="th-sit" data-chart-caption="">
        <Hero scene="war_room" home={me?.id} mood="neutral" kicker="Your move" title={item.title} navy />
      </div>
      <div className="th-ans">
        {goal && (
          <p className="sc-goal" data-move-goal="">
            <b>{goalName(goal, goal.label)}</b>
            {goalFig ? `: ${goalFig}` : ''}
            {goal.met ? ' · On track' : goal.failed ? ' · Off track' : ''}
          </p>
        )}
        <p className="ask" id={askId}>
          Which move for your mission this month?
        </p>
        <BackgroundButton
          id={`${askId}-bg`}
          open={bgOpen}
          onToggle={toggleBg}
        />
        {guide && mv.guide && (
          <p className="call-guide" data-call-guide="">
            <b>Chief of Staff:</b> {mv.guide}
          </p>
        )}
        <div className="opts" data-region="answers" role="group" aria-labelledby={askId}>
          {cards.map((c, i) => {
            const a = stateOf(c);
            const chosen = !!a && !a.proposed;
            const goals = [c.breaks.length ? `Breaks: ${c.breaks.join(', ')}` : '', c.hurts.length ? `Hurts: ${c.hurts.join(', ')}` : '', c.helps.length ? `Helps: ${c.helps.map((x) => goalWords(x, status)).join(', ')}` : '']
              .filter(Boolean)
              .join('. ');
            const odds = c.successChance == null ? '' : `${Math.round(c.successChance <= 1 ? c.successChance * 100 : c.successChance)}% chance.`;
            // F-04-1: an order the month cannot pay says so on the card before the press (a staff
            // proposal holds no capital, so it is priced like a new order)
            const short = chosen ? null : capitalBlock(c.pc ?? 0, month);
            return (
              <div key={c.id} className="opt-pair" data-short={short ? '' : undefined}>
                <AnswerCard
                  n={i + 1}
                  id={c.id}
                  lead="Order: "
                  label={c.label}
                  hidden={c.pc ? ` · ◆ ${c.pc}` : ''}
                  pc={-(c.pc ?? 0)}
                  adds={chosen ? 0 : (c.pc ?? 0)}
                  leaves={chosen || !c.action ? undefined : leavesIf({ orderType: c.action.type })}
                  rec={c.advisers.length ? advisersLine(c) : undefined}
                  fx={goals ? `${goals}.` : 'No goal moves that we can see.'}
                  fxTone={c.breaks.length + c.hurts.length ? 'risk' : c.helps.length ? 'help' : undefined}
                  more={[c.why ? `"${callWhy(c)}"` : "", odds, a?.proposed ? 'Your Chief of Staff proposes it: Choose all recommended chooses it.' : ''].filter(Boolean).join(' ')}
                  disabled={short ? blockLine(short) : undefined}
                  note={short ? undefined : refused[c.id]}
                  face={short ? `Needs ◆ ${short.need?.need ?? c.pc}` : undefined}
                  chosen={chosen}
                  onPreview={(on) => setPreview(on ? { key: item.key, id: c.id } : null)}
                  onChoose={(e) => {
                    if (chosen) return;
                    const seal = e.currentTarget.querySelector('[data-seal-target]');
                    void chooseMove(item, c).then((r) => {
                      if (r?.ok) {
                        sound.play('stamp');
                        if (c.pc) void spendSeals(capitalBank(), seal, { count: Math.min(c.pc, 4) });
                      } else if (r && !r.ok) {
                        sound.play('refuse');
                        setRefused((m) => ({ ...m, [c.id]: r.block?.reason ?? 'This order needs a confirmation: give it from All orders.' }));
                      }
                    });
                  }}
                  aria={`Order: ${c.label}${c.pc ? `, spends ◆ ${c.pc}` : ''}${c.advisers.length ? `, ${advisersLine(c).toLowerCase()}` : ''}${short ? `. ${blockLine(short)}` : '. Choose'}`}
                />
                <CapitalFix block={short} m={month} />
                {chosen && (
                  <button type="button" className="wc-btn small" onClick={() => unchooseMove(c)} aria-label={`Undo: ${c.label}`}>
                    Undo
                  </button>
                )}
              </div>
            );
          })}
          {item.state !== 'decided' && <SkipCard item={item} />}
        </div>
        <p className="skipline" data-leave="">
          If you leave it: <b>no order this month</b> (Free).{' '}
          <button type="button" className="v5-link sc-allorders" onClick={() => setFocus({ kind: 'catalog' })} data-all-orders="">
            All orders
          </button>
        </p>
        <SceneNext item={item} />
        {bgOpen && (
          <section className="bg sc-bg" id={`${askId}-bg`} aria-label="Background">
            <h3>Background</h3>
            <p>Your advisers each propose one move for your mission. The order you choose runs when you execute and spends its capital; the others do not run.</p>
            {goal && <p>{goal.label}</p>}
          </section>
        )}
      </div>
    </article>
  );
}

/** "Taipei comes to the table": a goal named by the engine, in the mission line's short words. */
function goalWords(label: string, status: ReturnType<typeof useGameStore.getState>['objectiveStatus']): string {
  const c = status.find((x) => x.label === label);
  return c ? goalName(c, c.label) : label;
}

/** The recommended orders: Choose each one, or skip (they do not run). */
function OrdersThing({ item }: { item: AgendaItem }) {
  const actions = useGameStore((s) => s.pendingActions);
  const remove = useGameStore((s) => s.removePendingAction);
  const unchoose = (i: number) => useGameStore.setState((s) => ({ pendingActions: s.pendingActions.map((a, j) => (j === i ? { ...a, proposed: true } : a)) }));
  const idx = (item.orders ?? []).filter((i) => actions[i]);
  return (
    <article className="thing is-simple" data-thing="orders" aria-label={item.title}>
      <div className="th-sit" data-chart-caption="">
        <div className="th-hero is-text">
          <div className="txt">
            <span className="kick">Your advisers propose these orders</span>
            <h1 className="hero-title">{item.title}</h1>
            <p className="hero-quote">An order you choose spends its political capital when you execute. One you do not choose does not run.</p>
          </div>
        </div>
      </div>
      <div className="th-ans">
        <h2 className="ask">Choose the orders you want, or skip (last card).</h2>
        <div className="opts">
          {idx.map((i) => {
            const a = actions[i];
            const pc = pcCost(a.type);
            const who = a.why?.split(':')[0] ?? 'Chief of Staff';
            const why = a.why?.split(':').slice(1).join(':').trim();
            const fx = proposalEffects(a);
            return (
              <div key={`${a.label}-${i}`} className="opt-pair">
                <AnswerCard
                  n={idx.indexOf(i) + 1}
                  id={`order-${i}`}
                  lead="Order: "
                  label={a.label}
                  hidden={pc ? ` · ◆ ${pc}` : ''}
                  pc={-pc}
                  rec={`Recommended by your ${who}${why ? `: "${why}"` : ''}`}
                  fx={fx ? `Will change: ${fx}` : 'Free of side effects we can see.'}
                  fxTone={a.preview?.missionWarning ? 'risk' : undefined}
                  more={[a.preview?.successChance != null ? `${Math.round(a.preview.successChance <= 1 ? a.preview.successChance * 100 : a.preview.successChance)}% chance.` : '', a.preview?.missionWarning ?? ''].filter(Boolean).join(' ')}
                  chosen={!a.proposed}
                  leaves={a.proposed ? leavesIf({ orderType: a.type }) : undefined}
                  onChoose={() => {
                    if (a.proposed && approveProposal(i).ok) sound.play('stamp');
                  }}
                  aria={`Order: ${a.label}${pc ? `, spends ◆ ${pc}` : ''}. Choose`}
                />
                {!a.proposed ? (
                  <button type="button" className="wc-btn small" onClick={() => unchoose(i)}>
                    Undo
                  </button>
                ) : (
                  <button type="button" className="wc-btn small" onClick={() => remove(i)} aria-label={`Remove ${a.label}`}>
                    Remove
                  </button>
                )}
              </div>
            );
          })}
          {idx.some((i) => actions[i].proposed) && <SkipCard item={item} />}
        </div>
      </div>
    </article>
  );
}

/** Your own orders (optional): the advisers' order ideas and All orders. */
function OwnOrdersThing({ item, compact }: { item: AgendaItem; compact: boolean }) {
  const setFocus = useGameStore((s) => s.setFocus);
  const L = useLayout();
  // As many order ideas as the room holds without scrolling; "Show n more" brings the rest
  const max = compact || L.short ? 2 : L.tallPlus ? 6 : 3;
  return (
    <article className="thing is-own" data-thing="own" aria-label={item.title}>
      <div className="own-head">
        <h1 className="hero-title">Your own orders</h1>
        <p>Optional. Give any order you like this month; each one costs political capital.</p>
        <button type="button" className="wc-btn" onClick={() => setFocus({ kind: 'catalog' })} data-all-orders="">
          <IconSearch size={16} aria-hidden /> All orders
        </button>
      </div>
      <AdvisorList max={max} />
      <SkipCard item={item} />
    </article>
  );
}

/**
 * First focus (layout.md 3.3): when a scene arrives the focus goes to its first answer, unless the
 * player is elsewhere (a sheet, a field, the band): only from nothing, the page, or the panel itself.
 */
function useFirstAnswer(key: string | undefined) {
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!key || key === last.current) return;
    last.current = key;
    const a = document.activeElement;
    const free = !a || a === document.body || !!a.closest('article.thing, [data-map-panel="left"], [data-region="bar"], [data-region="list"]');
    if (!free) return;
    const first = document.querySelector<HTMLButtonElement>('article.thing [data-region="answers"] .opt:not(:disabled)');
    first?.focus({ preventScroll: true });
  }, [key]);
}

/** The current thing of the month, by kind. */
export function Thing({ compact = false }: { compact?: boolean }) {
  const agendaKey = useGameStore((s) => s.agendaKey);
  useGameStore((s) => s.decisionChoices);
  useGameStore((s) => s.reviewed);
  useGameStore((s) => s.pendingActions);
  useGameStore((s) => s.skipped);
  useGameStore((s) => s.missionImpact);
  useGameStore((s) => s.deskShown);
  useLayout();
  const items = agendaItems();
  const item = currentItem(items, agendaKey);
  useFirstAnswer(item?.key);
  if (!item)
    return (
      <article className="thing is-own" data-thing="quiet" aria-label="A quiet month">
        <div className="own-head">
          <h1 className="hero-title">A quiet month</h1>
          <p>No crisis and no call needs your answer. Use the month: give an order, or let it run.</p>
        </div>
        <AdvisorList max={6} />
      </article>
    );
  if (item.kind === 'crisis' || item.kind === 'meeting') return <DecisionThing key={item.key} item={item} compact={compact} />;
  if (item.kind === 'meetings') return <SmallMeetingsThing key={item.key} item={item} />;
  if (item.kind === 'move') return <MoveThing key={item.key} item={item} />;
  if (item.kind === 'orders') return <OrdersThing key={item.key} item={item} />;
  return <OwnOrdersThing key={item.key} item={item} compact={compact} />;
}
