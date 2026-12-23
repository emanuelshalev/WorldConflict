/* The month's logic shared by both direction mockups (art director, iteration 5 Design).
   No engine here: every figure comes from window.WC_FIX (a real seeded month and the real
   result of each path through it). The pages only differ in look and staging. */
(function () {
  'use strict';
  var F = window.WC_FIX;
  var NAMES = { USA: 'United States', IRN: 'Iran', ARE: 'United Arab Emirates', ISR: 'Israel', GBR: 'United Kingdom', CHN: 'China', RUS: 'Russia', SAU: 'Saudi Arabia' };
  var SHORT = { USA: 'US', IRN: 'Iran', ARE: 'UAE', ISR: 'Israel', GBR: 'UK' };

  /* Motion: the values of ui/src/lib/motion.ts (DUR, EASE). Transform and opacity only. */
  var DUR = { press: 80, quick: 140, move: 280, travel: 420, page: 360, scene: 600 };
  var EASE = { out: 'cubic-bezier(0.16, 1, 0.3, 1)', stamp: 'cubic-bezier(.2, 1.6, .4, 1)', back: 'cubic-bezier(.34, 1.56, .64, 1)', flight: 'cubic-bezier(.34, 1.3, .64, 1)', inn: 'cubic-bezier(.5, 0, .75, 0)' };
  var params = new URLSearchParams(location.search);
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return params.get('motion') === 'off' || !!(mq && mq.matches); }

  /** Animate (Web Animations API). Reduced motion: a 120 ms fade at most, or nothing. */
  function anim(el, frames, opts) {
    if (!el || !el.animate) return null;
    opts = opts || {};
    if (reduced()) {
      if (opts.fade === false) return null;
      return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'linear', fill: 'backwards' });
    }
    return el.animate(frames, { duration: opts.duration || DUR.move, easing: opts.easing || EASE.out, delay: opts.delay || 0, fill: opts.fill || 'backwards' });
  }
  /** One lead and a short wave after it: each child enters 40 ms after the one before. */
  function wave(list, from, opts) {
    opts = opts || {};
    Array.prototype.forEach.call(list, function (el, i) {
      anim(el, [{ opacity: 0, transform: from || 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: opts.duration || DUR.move, delay: (opts.delay || 0) + i * (opts.step || 40) });
    });
  }
  /** Fly a clone of `node` from one element to another on a fixed layer (flyBetween's arc). */
  function fly(node, from, to, opts) {
    opts = opts || {};
    if (reduced() || !node || !from || !to) return Promise.resolve();
    var a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    if (!a.width || !b.width) return Promise.resolve();
    var n = node.cloneNode(true);
    n.setAttribute('aria-hidden', 'true');
    n.removeAttribute('id');
    var w = a.width, h = a.height;
    n.style.cssText = 'position:fixed;margin:0;pointer-events:none;z-index:90;will-change:transform;left:' + a.left + 'px;top:' + a.top + 'px;width:' + w + 'px;height:' + h + 'px';
    document.body.appendChild(n);
    var dx = b.left + b.width / 2 - (a.left + w / 2), dy = b.top + b.height / 2 - (a.top + h / 2), arc = opts.arc == null ? 60 : opts.arc;
    var an = n.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
      { transform: 'translate(' + dx * 0.5 + 'px,' + (dy * 0.5 - arc) + 'px) scale(1.25) rotate(' + (opts.rotate || 20) + 'deg)', offset: 0.5 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + (opts.end || 0.62) + ') rotate(0deg)' },
    ], { duration: opts.duration || DUR.travel, easing: EASE.flight, fill: 'forwards' });
    return an.finished.then(function () { n.remove(); }, function () { n.remove(); });
  }
  /* Skippable from the first frame: any press or key finishes every running animation. */
  function skipAll() {
    if (!document.getAnimations) return false;
    var running = document.getAnimations().filter(function (x) { return x.playState === 'running' && !(x.effect && x.effect.target && x.effect.target.closest && x.effect.target.closest('svg.art')); });
    running.forEach(function (x) { try { x.finish(); } catch (e) { /* infinite */ } });
    return running.length > 0;
  }
  ['pointerdown', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { skipAll(); }, { capture: true }); });

  /* Idle: after 15 s with no input every scene loop holds its frame (as useIdle in motion.ts). */
  var idleT;
  function wake() { document.documentElement.classList.remove('wc-idle'); clearTimeout(idleT); idleT = setTimeout(function () { document.documentElement.classList.add('wc-idle'); }, 15000); }
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { window.addEventListener(t, wake, { passive: true, capture: true }); });
  wake();

  /* One formatter for a figure (goal C5): one decimal at most, no trailing .0, a real minus. */
  function num(v) { var r = Math.round(v * 10) / 10; return (r < 0 ? '−' : '') + String(Math.abs(r)); }
  function signed(v) { var r = Math.round(v * 10) / 10; return r === 0 ? '0' : (r > 0 ? '+' : '−') + String(Math.abs(r)); }
  function pct(v) { return num(v) + '%'; }

  /** An answer's effects as words with sizes ("How much?"): the engine's own effect keys. */
  function effectRows(effects, tensionDelta) {
    var rows = [];
    Object.keys(effects || {}).forEach(function (k) {
      var v = effects[k];
      if (k === 'pc') return; // shown as the cost
      var label;
      if (k === 'approval') label = 'Approval';
      else if (k.indexOf('relations:') === 0) label = (NAMES[k.slice(10)] || k.slice(10)) + "'s view of you";
      else if (k === 'relationsAllies') label = "Allies' view of you";
      else if (k === 'growth') label = 'Growth';
      else if (k === 'mobilization') label = 'Mobilization';
      else if (k === 'stability') label = 'Stability';
      else if (k === 'legitimacy') label = 'Legitimacy';
      else label = k;
      var good = v > 0;
      rows.push({ key: k, label: label, value: v, text: signed(v) + (k === 'growth' ? ' pts' : ''), good: good, country: k.indexOf('relations:') === 0 ? k.slice(10) : null });
    });
    if (tensionDelta) rows.push({ key: 'tension', label: 'World tension', value: tensionDelta, text: signed(tensionDelta), good: tensionDelta < 0, country: null });
    return rows;
  }

  /* ---------------- The month's state: three subjects, each starting from its default ---------------- */
  var SUBJECTS = ['crisis', 'move', 'call'];
  var DEFAULTS = { crisis: F.crisis.defaultId, move: 'hold', call: F.call.defaultId };
  var state = { step: 'open', pick: { crisis: DEFAULTS.crisis, move: DEFAULTS.move, call: DEFAULTS.call }, mine: { crisis: false, move: false, call: false }, executed: false };

  function crisisOpt(id) { return F.crisis.options.filter(function (o) { return o.id === id; })[0]; }
  function moveCard(id) { return F.move.cards.filter(function (c) { return c.id === id; })[0]; }
  function callOpt(id) { return F.call.options.filter(function (o) { return o.id === id; })[0]; }
  function option(subject, id) { return subject === 'crisis' ? crisisOpt(id) : subject === 'move' ? moveCard(id) : callOpt(id); }
  function options(subject) { return subject === 'crisis' ? F.crisis.options : subject === 'move' ? F.move.cards : F.call.options; }
  var MOVE_KEY = { 'order:0': 'address', 'order:1': 'court', hold: 'hold' };

  /** The calendar: three meetings attended a month. Taking the call fills it; the visit goes to the deputy. */
  function staffRows() {
    var callTaken = state.pick.call !== 'deputy';
    return F.staff.map(function (s) {
      var full = callTaken && s.id === 'mtg_0_3';
      return { id: s.id, kind: s.kind, title: s.title, speaker: s.speaker, answer: full ? s.deputyLabel : s.pickLabel, pc: full ? 0 : s.pc, hurts: full ? [] : s.hurts, helps: full ? [] : s.helps, calendarFull: full, deputyDesc: s.deputyDesc };
    });
  }
  function meetingsAttended() { return (state.pick.call !== 'deputy' ? 1 : 0) + staffRows().filter(function (r) { return !r.calendarFull; }).length; }
  function spent() {
    var s = crisisOpt(state.pick.crisis).pc + moveCard(state.pick.move).pc + callOpt(state.pick.call).pc;
    staffRows().forEach(function (r) { s += r.pc; });
    return s;
  }
  function capital() {
    var bank = F.capital.bank, used = spent(), left = bank - used;
    return { bank: bank, spent: used, left: left, income: F.capital.income, cap: F.capital.cap, next: Math.min(F.capital.cap, left + F.capital.income), lost: Math.max(0, left + F.capital.income - F.capital.cap) };
  }
  /** What a different answer would leave: can it be paid now? (never a card the player cannot answer) */
  function affordable(subject, id) {
    var cur = option(subject, state.pick[subject]).pc, next = option(subject, id).pc;
    var extra = 0;
    if (subject === 'call') { // taking the call moves the visit to the deputy, which frees its cost
      var visit = F.staff.filter(function (s) { return s.id === 'mtg_0_3'; })[0];
      var takenNow = state.pick.call !== 'deputy', takenNext = id !== 'deputy';
      if (takenNow !== takenNext) extra = takenNext ? -visit.pc : visit.pc;
    }
    return capital().left - (next - cur) - extra >= 0;
  }
  function choose(subject, id) { state.pick[subject] = id; state.mine[subject] = true; }
  function reset() { state.step = 'open'; SUBJECTS.forEach(function (k) { state.pick[k] = DEFAULTS[k]; state.mine[k] = false; }); state.executed = false; }
  function staffPicks() { state.pick.crisis = F.crisis.missionCard; state.pick.move = F.move.cards.filter(function (c) { return c.side === 'mission'; })[0].id; state.pick.call = DEFAULTS.call; SUBJECTS.forEach(function (k) { state.mine[k] = true; }); }

  /* ---------------- The result: the real /turn response for this path ---------------- */
  function resultKey() { return state.pick.crisis + '|' + MOVE_KEY[state.pick.move] + '|' + state.pick.call; }
  function result() {
    var r = F.results[resultKey()];
    var choiceAppr = 0;
    r.decisions.forEach(function (d) { (d.facts || []).forEach(function (f) { if (f.label === 'Approval') choiceAppr += f.after - f.before; }); });
    r.orders.forEach(function (o) { (o.facts || []).forEach(function (f) { if (f.label === 'Approval') choiceAppr += f.after - f.before; }); });
    var tot = r.deltas.approval.after - r.deltas.approval.before;
    return { r: r, lead: r.decisions[r.yourMove && r.yourMove.ref === 'decision' ? r.yourMove.index : 0], approval: { before: r.deltas.approval.before, after: r.deltas.approval.after, total: tot, choices: choiceAppr, rest: tot - choiceAppr } };
  }
  /** Scene art per answer: kinds.ts sceneForChoice, with an explicit scene for the back channel (a data proposal). */
  var SCENE = { strike: 'airstrike', escort: 'deployment', oman: 'ceasefire', 'order:0': 'address', 'order:1': 'summit_are', hold: 'cabinet' };
  function sceneFor(subject, id) { return SCENE[id] || 'war_room'; }
  function moodFor(status) { return status === 'DONE' ? 'good' : status === 'FAILED' ? 'bad' : 'neutral'; }
  function stampWord(status) { return status === 'DONE' ? 'Done' : status === 'FAILED' ? 'Failed' : status === 'PARTIAL' ? 'Mixed' : 'Decided'; }

  /* ---------------- The honesty layer: what feeds each element ---------------- */
  var NOTES = {
    month: 'Month and date: worldState.turn, worldState.date, worldState.maxTurns. No change.',
    mission: 'Mission goals: objectiveStatus[] (short, state, now, need, unit) from the month payload; the same values the goal tests (one formatter, goal C5, B4 lib/numbers.ts). No engine change.',
    capital: 'Capital: worldState.politicalCapital (3), pcIncome (3 in a Flashpoint), pcCap (6). Each cost is advice.calls[].cards[].pc (the price of the order included) and the staff stack from advice.prices. Spent, left and next month: lib/budget.ts capitalOutlook. No engine change.',
    earn: 'How to get more: income, carry-over and cap are real (src/core/costs.ts). The line marked PLACEHOLDER is the game designer\'s earning rule, being written now: not in the engine or the payload today. If it ships it is a costs.ts change (fingerprinted, benchmarks regenerate).',
    approval: 'Approval in the state band: the player country\'s approval from worldState. One formatter for every surface (goal C5).',
    opening: 'Opening headline and text: worldState.eventQueue[0] (the scripted event of the flashpoint: title, description). No change.',
    hook: 'How it got here: the flashpoint\'s hook (data/flashpoints/hormuz-convoy.json), today read by the title screen through /api/scenarios. The month screen needs it in the month payload or a client cache: a small payload addition (B1).',
    crisisTitle: 'Crisis title and full sentence: pendingDecisions[0].title and situation. No change.',
    ask: 'The ask line: a NEW optional field `ask` on the crisis (architect section 8.3), carried on the pending decision; it falls back to the title on old saves. The words shown here are the art director\'s placeholder; the content consultant and the game designer write the real ones.',
    answer: 'Answer label and description: pendingDecisions[0].options[].label and description. No change.',
    cost: 'Cost on the answer: advice.calls[0].cards[].pc (price included). "Free" when 0. No change.',
    tags: 'Helps and hurts: advice.calls[0].cards[].helps and hurts (missionImpact). Kept on every answer (K-5). No change.',
    effects: 'Effects with sizes ("How much?", W-4): options[].effects and tensionDelta, written as words and signed numbers. No change.',
    backers: 'Who backs it and why: cards[].advisers and cards[].why. No change.',
    default: 'The default: decision.defaultOptionId (the cabinet\'s pick, what Execute runs if you do nothing) and call.skip.text. Every subject starts from its default (the owner\'s "starting from defaults"). The engine already runs it; engine section 8.2 makes every default affordable.',
    scene: 'Scene art: the game\'s own scenes (ui/src/scenes/art) rendered as static SVG. The crisis shows the war room: today kinds.ts falls back to the chamber for this crisis, a one-line CRISIS_SCENES entry (B2). Reply via Muscat shows the back-channel scene: today it falls back to the chamber, an explicit `scene` on the option in hormuz-convoy.json (data).',
    map: 'Map: SVG drawn from ui/public/world.geojson (no WebGL, so the phone gets it too). Subject countries: decision.affectedCountries. The marks of an answer come only from its own data: its actions (MILITARY_AIRSTRIKE on IRN) and its effects keys relations:XXX with their signs. The named places (Fujairah, Bandar Abbas, Muscat) are NEW content: a `places` list per flashpoint (name, lat, lon), written with the crisis text.',
    move: 'Mission move: advice.calls[] kind "move" (cards: label, pc, helps, bonusHelps, why, advisers; the Hold card). The order itself is a real engine order (DOMESTIC_PROPAGANDA, DIPLOMACY_IMPROVE_RELATIONS on ARE). No change.',
    call: 'The one more card: worldState.agenda mtg_0_0 (a CALL from Iran: speaker, quote, options), its prices from advice.prices and helps and hurts from missionImpact. Which card is "the one more card" is the game designer\'s month rule (assumed here: the meeting that touches a primary goal). The engine section 8.1 removes repeated calls; this one is new.',
    calendar: 'The calendar: the engine\'s rule of three meetings attended a month (kept, W-6). Which meeting falls to the deputy when it is full follows the agenda order, as the engine does today. The screen only shows the rule.',
    staff: 'Your staff handles the rest: advice.meetingPicks and advice.routine, with their costs (advice.prices) and their hurts. Folded with its count and cost, one tap to open (K-17). The order idea (Reform program) is advice.staffOrders: not sent unless you add it.',
    plan: 'What will happen: computed in the browser from the choices (lib/agenda reviewRows, lib/budget). Nothing is sent before Execute.',
    execute: 'Execute: the real request is POST /turn with decisions and playerActions. The mock shows the real /turn response for this exact path, precomputed for all 36 paths (seed 4242, algorithmic rivals).',
    lead: 'The result card leads with your own move: turnReport.yourMove points at turnReport.decisions[i] (headline, choice, facts, reaction, status, reason). Art for the answer you chose (K-1, K-6). No engine change.',
    stamp: 'The stamp: the outcome status (src/core/status.ts) rendered by lib/outcome.ts, never inferred from numbers (DONE here). No change.',
    figure: 'Approval for the month: turnReport.deltas.approval before and after, split into your choices (the approval facts of your decisions and orders) and everything else (the rest). One figure, one formatter (C5): the same number the band and the goal line show.',
    others: 'Your other moves: turnReport.orders[] and the other turnReport.decisions[] (calls and meetings, attended or handled by staff). No change.',
    goalsAfter: 'Goals after the month: objectiveStatus[] from the /turn response. No change.',
    next: 'Next month: pendingDecisions of the /turn response (its first crisis title). Capital next month: worldState.politicalCapital after the turn. No change.',
    paper: 'The paper: newspaper[] of the /turn response, in the engine\'s order (K-2). No change.',
    front: 'The front: turnReport.wars[] (frontBefore, frontAfter) for the war with Iran. No change.',
    relations: 'Who moved: turnReport.yourView[] (before, after) for the countries your choices touched. No change.',
    keys: 'Keyboard: 1 to 4 choose an answer, Enter goes on, B opens the background, Esc closes. Focus moves to the new step\'s heading. Interface only.',
    motion: 'Motion: the DUR and EASE values of ui/src/lib/motion.ts, transform and opacity only, about 300 ms per step, any press or key finishes it, reduced motion gives fades only, scene loops hold after 15 s idle. Nothing advances by itself.',
  };

  window.WCM = {
    F: F, NAMES: NAMES, SHORT: SHORT, DUR: DUR, EASE: EASE, params: params, reduced: reduced, anim: anim, wave: wave, fly: fly, skipAll: skipAll,
    num: num, signed: signed, pct: pct, effectRows: effectRows,
    SUBJECTS: SUBJECTS, DEFAULTS: DEFAULTS, state: state, option: option, options: options, crisisOpt: crisisOpt, moveCard: moveCard, callOpt: callOpt,
    staffRows: staffRows, meetingsAttended: meetingsAttended, capital: capital, affordable: affordable, choose: choose, reset: reset, staffPicks: staffPicks,
    result: result, resultKey: resultKey, sceneFor: sceneFor, moodFor: moodFor, stampWord: stampWord, NOTES: NOTES,
    notesOn: params.get('notes') === '1' || location.hash === '#notes',
  };
})();
