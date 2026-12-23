/* The month's logic for the Atlas prototype (art director, iteration 5 Design, revised after the concept test).
   No engine here: every figure comes from window.WC_FIX (a real seeded month and the real result of each path
   through it, computed by the game's own routes). The page only stages it. */
(function () {
  'use strict';
  var F = window.WC_FIX;
  var NAMES = { USA: 'United States', IRN: 'Iran', ARE: 'United Arab Emirates', ISR: 'Israel', GBR: 'United Kingdom', CHN: 'China', RUS: 'Russia', SAU: 'Saudi Arabia', OMN: 'Oman' };
  var SHORT = { USA: 'US', IRN: 'Iran', ARE: 'UAE', ISR: 'Israel', GBR: 'UK', OMN: 'Oman' };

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
  var idleT;
  function wake() { document.documentElement.classList.remove('wc-idle'); clearTimeout(idleT); idleT = setTimeout(function () { document.documentElement.classList.add('wc-idle'); }, 15000); }
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { window.addEventListener(t, wake, { passive: true, capture: true }); });
  wake();

  /* One formatter (the design review 4.1): whole numbers by rounding to the nearest on every figure,
     a change is the difference of the two figures shown, a real minus sign. Growth keeps one decimal. */
  var MINUS = '−';
  function whole(v) { return Math.round(v); }
  function num(v, isPct) { var r = whole(v, isPct); return (r < 0 ? MINUS : '') + String(Math.abs(r)); }
  function pct(v) { return num(v, true) + '%'; }
  function sgn(r) { return r === 0 ? '0' : (r > 0 ? '+' : MINUS) + String(Math.abs(r)); }
  function signed(v) { return sgn(Math.round(v)); }
  /** The change between two shown figures, as shown: 44% to 42% is −2. */
  function delta(before, after, isPct) { return whole(after, isPct) - whole(before, isPct); }
  function change(before, after, isPct) { return sgn(delta(before, after, isPct)); }

  /* Names: a leader always with the country (the concept test: "Prime Minister Andy Burnham, with no country"). */
  var PEOPLE = [
    ['Supreme Leader Mojtaba Khamenei', "Iran's Supreme Leader, Mojtaba Khamenei"],
    ['Supreme Leader Khamenei', "Iran's Supreme Leader"],
    ['Prime Minister Andy Burnham', "Britain's Prime Minister, Andy Burnham"],
    ['Prime Minister Burnham', "Britain's Prime Minister"],
    ['President Mohamed bin Zayed', "the UAE's President, Mohamed bin Zayed"],
  ];
  function people(t) { t = String(t || ''); PEOPLE.forEach(function (p) { t = t.split(p[0]).join(p[1]); }); return t.replace(/^the /, 'The '); }

  /* Terms explained where they appear (the glossary's words). */
  var TERMS = {
    IRGC: "Iran's Revolutionary Guards, who run its fast attack boats",
    mobilization: 'How much of your army is called up and ready',
    front: 'Who holds the ground in the war with Iran, from 0 to 100: above 50 you hold more',
    score: 'Your game score: 100 at the start; a score of 111 or more is a bonus goal',
    tension: 'How close the world is to a wider war, from 0 to 100',
    approval: 'The share of voters who back you',
    view: "How a country's government sees you, from −100 to +100",
    capital: 'The favours and attention a leader can spend: orders and some answers cost it',
  };

  /* Words the engine gets wrong today, shown as the content fix proposes and marked in the notes view. */
  var FIXWORDS = {
    'call:firm': { label: 'Demand they stop first', description: 'No talks until the attacks on shipping stop.' },
    'crisis:oman': { label: 'Reply through Oman' },
  };
  function words(subject, o) { var f = FIXWORDS[subject + ':' + o.id]; return f ? { label: f.label, description: f.description || o.description, fixed: true } : { label: o.label, description: o.description, fixed: false }; }

  function poss(id) { return id === 'ARE' ? "The UAE's" : id === 'USA' ? "The United States'" : (NAMES[id] || id) + "'s"; }
  /** An answer's effects as words with sizes ("How much?"): the engine's own effect keys, rounded. */
  function effectRows(effects, tensionDelta) {
    var rows = [];
    Object.keys(effects || {}).forEach(function (k) {
      var v = effects[k];
      if (k === 'pc') return;
      var label, term = null;
      if (k === 'approval') { label = 'Approval'; term = 'approval'; }
      else if (k.indexOf('relations:') === 0) { label = poss(k.slice(10)) + ' view of you'; term = 'view'; }
      else if (k === 'relationsAllies') label = "Allies' view of you";
      else if (k === 'growth') label = 'Growth of the economy';
      else if (k === 'mobilization') { label = 'Mobilization'; term = 'mobilization'; }
      else if (k === 'stability') label = 'Stability at home';
      else if (k === 'legitimacy') label = 'Legitimacy';
      else label = k;
      var text = k === 'growth' ? (v > 0 ? '+' : MINUS) + Math.abs(v).toFixed(1) + ' points' : Math.round(v) === 0 ? (v > 0 ? 'a little up' : 'a little down') : 'about ' + signed(v);
      rows.push({ key: k, label: label, value: v, text: text, good: k === 'mobilization' ? null : v > 0, term: term });
    });
    if (tensionDelta) rows.push({ key: 'tension', label: 'World tension', value: tensionDelta, text: 'about ' + signed(tensionDelta), good: tensionDelta < 0, term: 'tension' });
    return rows;
  }

  /* ---------------- The month's state: three cards, each starting from its default ---------------- */
  var SUBJECTS = ['crisis', 'move', 'call'];
  var DEFAULTS = { crisis: F.crisis.defaultId, move: 'hold', call: F.call.defaultId };
  var state = { step: 'open', pick: { crisis: DEFAULTS.crisis, move: DEFAULTS.move, call: DEFAULTS.call }, mine: { crisis: false, move: false, call: false }, executed: false };

  function crisisOpt(id) { return F.crisis.options.filter(function (o) { return o.id === id; })[0]; }
  function moveCard(id) { return F.move.cards.filter(function (c) { return c.id === id; })[0]; }
  function callOpt(id) { return F.call.options.filter(function (o) { return o.id === id; })[0]; }
  function option(subject, id) { return subject === 'crisis' ? crisisOpt(id) : subject === 'move' ? moveCard(id) : callOpt(id); }
  function options(subject) { return subject === 'crisis' ? F.crisis.options : subject === 'move' ? F.move.cards : F.call.options; }
  var MOVE_KEY = { 'order:0': 'address', 'order:1': 'court', hold: 'hold' };

  /** The rest of the calendar: in month 1 every other meeting goes to a minister, free (month rules, month 1). */
  function staffRows() {
    return F.staff.map(function (s) {
      return { id: s.id, kind: s.kind, title: people(s.title), speaker: people(s.speaker), answer: s.deputyLabel, desc: s.deputyDesc, pc: 0, effects: s.deputyEffects || {}, suggestion: s.pickLabel, suggestionPc: s.pc, suggestionHurts: s.hurts };
    });
  }
  function spent() { return crisisOpt(state.pick.crisis).pc + moveCard(state.pick.move).pc + callOpt(state.pick.call).pc; }
  /** Goals that still pay +1 the first month they are met: primary goals unmet at the start (month rule C2). */
  function goalsThatPay() { return F.mission.goals.filter(function (g) { return !g.bonus && g.state !== 'on_track'; }); }
  function capital() {
    var bank = F.capital.bank, used = spent(), left = bank - used;
    return { bank: bank, spent: used, left: left, income: F.capital.income, cap: F.capital.cap, next: Math.min(F.capital.cap, left + F.capital.income), lost: Math.max(0, left + F.capital.income - F.capital.cap), pay: goalsThatPay() };
  }
  /** Can a different answer be paid now? The fix is named when it cannot. */
  function affordable(subject, id) { return capital().left - (option(subject, id).pc - option(subject, state.pick[subject]).pc) >= 0; }
  function fixFor(subject, id) {
    var need = option(subject, id).pc - option(subject, state.pick[subject]).pc - capital().left;
    var frees = SUBJECTS.filter(function (k) { return k !== subject && option(k, state.pick[k]).pc >= need; }).map(function (k) { return { subject: k, label: option(k, state.pick[k]).label, frees: option(k, state.pick[k]).pc }; });
    return { need: need, frees: frees };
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
    var b = r.deltas.approval.before, a = r.deltas.approval.after, shown = delta(b, a, true);
    var mine = Math.round(choiceAppr);
    return { r: r, lead: r.decisions[r.yourMove && r.yourMove.ref === 'decision' ? r.yourMove.index : 0], approval: { before: b, after: a, total: shown, choices: mine, rest: shown - mine } };
  }
  /** Scene art per answer. Escort has no naval scene in the game: the frame shows my own new art, marked. */
  var SCENE = { strike: 'airstrike', escort: 'escort', oman: 'ceasefire', 'order:0': 'address', 'order:1': 'summit_are', hold: 'cabinet', talks: 'call', firm: 'call', hangup: 'call', deputy: 'call' };
  function sceneFor(subject, id) { return SCENE[id] || 'war_room'; }
  function stampWord(status) { return status === 'DONE' ? 'Done' : status === 'FAILED' ? 'Failed' : status === 'PARTIAL' ? 'Partly done' : 'Decided'; }

  /* ---------------- The honesty layer: what feeds each element ---------------- */
  var NOTES = {
    month: 'Month and date: worldState.turn, worldState.date, worldState.maxTurns. No change.',
    mission: 'Mission goals: objectiveStatus[] (short, state, now, need, unit). Shown as cards with the one formatter (whole numbers rounded to the nearest, the design review 4.1; B4 lib/numbers.ts). State words "On track", "Close", "Off track", and "Not yet" with its reason for a goal judged at the end of the game while the war goes on (the engine says off_track: interface wording from objectiveStatus plus turnReport.wars, B4). Goals that can still pay capital wear "+1 ◆". No engine change.',
    capital: 'Capital: worldState.politicalCapital (3), pcIncome (3 here), pcCap (6). Each cost is advice.calls[].cards[].pc. The band shows one figure, what is left after this month\'s choices (lib/budget.ts capitalOutlook). No engine change.',
    earn: 'How to get more: the game designer\'s rule (month-rules.md C2): +1 with next month\'s income the first month each primary goal is met, once per goal. NEW in the engine (B1: costs.ts GOAL_PAY, director.goalsPaid, report.capital); here computed in the page from the goals that are unmet at the start (2 still pay). Words without "Flashpoint" or "Analyst".',
    approval: 'Approval in the state band: the player country\'s approval, rounded to the nearest, the mission\'s 56% mark on the gauge. One figure on every surface.',
    opening: 'Month 1 keeps the briefing and Take office (K-18): the mission, one goal sentence and the goals as cards on one screen. Later months open on their first card. The opening event (worldState.eventQueue[0]) is the pin on the chart ("Tonight: Tanker ablaze off Fujairah"); its text is in the crisis\'s Background.',
    hook: 'Background: the opening event\'s text (the month opens on its first card, the design review 4.20), the full situation, who is who, and the flashpoint\'s hook (data/flashpoints/hormuz-convoy.json, today only on the title screen: a small payload addition, B1). Whole sentences, never cut (words section 2).',
    crisisTitle: 'Kicker and title: pendingDecisions[0].title and affectedCountries; kicker words by the content consultant ("Crisis · Iran"). No change.',
    ask: 'The ask line: the content consultant\'s line from ask-lines.json (us_midterm_clock: "Iran hit a tanker: do you end your pause on strikes?"), a NEW optional field `ask` on the decision (B1), falling back to the title on old saves. The call\'s ask is her call:war:terms line with the leader and his country.',
    answer: 'Answer label and description: options[].label and description. One answer\'s words are a proposed content fix (see "words").',
    words: 'Proposed words: "Reply via Muscat" names a capital for a government, so it reads "Reply through Oman" (the glossary: countries by name). The war call\'s firm answer reads "Demand a full withdrawal: no talks while their troops are on your soil" today, written for a land war; Iran has no troops on US soil. Shown here as "Demand they stop first: no talks until the attacks on shipping stop", a content change to the war call lines (content consultant, B1). The engine still records the old label.',
    terms: 'Terms explained in place: IRGC, Mobilization, the front, Score, World tension and a country\'s view, from the glossary (ui/src/lib/glossary.ts; IRGC, the front and Score need entries, B1). Leaders always with their country (the codex names, a display rule in B2).',
    cost: 'Cost seal on every answer: advice.calls[].cards[].pc, "Free" in words in the same seal (the design review 4.7). The answer you get if you leave it is always free (month rule D2).',
    tags: 'Helps and hurts naming the goals: advice cards helps and hurts (missionImpact). Kept on every answer (K-5).',
    effects: '"How much?" (W-4): options[].effects and tensionDelta as words with rough sizes, labelled "about" because they are forecasts (layout 6.1 row 8). Opens beside the card, never inside it, so the picture and the "If you leave it" line stay.',
    backers: 'Who backs it: cards[].advisers. No change.',
    default: 'If you leave it: decision.defaultOptionId (a meeting: its deputy answer), marked "If you leave it" on its own card, free by rule D2; Execute sends it as that card\'s answer. The recommended answer is a different thing and keeps "Recommended by {role}" (cards[].advisers); one card may carry both (the design review 4.3). No Skip card. The words document gives no name for the default; the glossary bans "staff pick".',
    recommended: 'Recommended by: advice cards advisers (the Chief of Staff recommends the escort, the Foreign Minister the reply via Oman). "Choose all recommended (n)" is the one tap (K-17), its cost on the button before the press.',
    stamp: 'Stamps: YOUR PICK on the player\'s choice and DONE on the result (lib/outcome.ts status), the "If you leave it" mark on the default. Kept from the desk direction (K-11); they sit in their own row on the card and never cover its text.',
    scene: 'Pictures: the chart takes the picture slot at every size (the design review 4.4); the game\'s scene for the card sits beside its title as a small print, with a night grade so it belongs to the chart. The crisis shows the war room (today kinds.ts falls back to the chamber: a CRISIS_SCENES entry, B2). Reply via Oman shows the ceasefire talks (the back channel gets its scene by kind, B2). The result leads with the picture of your own move.',
    escort: 'MISSING SCENE: the game has no naval scene, so "More escorts, no strikes" gets none of the existing ones (the deployment scene shows tanks in a desert). The frame shows the art director\'s own sketch of a night escort, marked as new art to build: a `naval_escort` scene kind (B2 kinds.ts and art).',
    map: 'The chart: SVG from ui/public/world.geojson (Mercator). The marks of an answer come only from its own data: its actions (MILITARY_AIRSTRIKE on IRN) and its relations:XXX effects. Lines from the United States enter from the chart\'s western edge, the way a great circle from Washington arrives, never from the inset box across Iran. Labels and chips are placed, then moved apart until none overlaps.',
    places: 'Places: a NEW optional `places` list per flashpoint (name, longitude, latitude: Fujairah, Bandar Abbas, Muscat, Abu Dhabi, the strait, where US forces stage), so every mark is data. Today in this prototype only.',
    camera: 'The camera: flown from the world to the Gulf in 280 ms (DUR.move, the 300 ms budget of the design review 4.21) once per load, transform only, skipped by any key or press, off with reduced motion. Interface art.',
    steps: 'The step strip: the month\'s three cards by name (layout 3.2), at most three words each, "Your pick" with a check shape once chosen; it replaces the list column. The same numbers on the chart marks and the plan. Never truncated: the full answer sits in the plan. At 720x450 it sits in the page flow with Execute as its last step (the design review 4.4).',
    move: 'Your first move: advice.calls[] kind "move", up to three order cards (label, pc, helps, bonusHelps, advisers, action), with "If you leave it: no order this month" under them, no Hold card (the design review 4.3, 4.12). The engine proposed two orders in this month, so two cards show. Tap your pick again, or "No order this month", to leave it. The goal line is objectiveStatus for the goal the mission card serves.',
    call: 'The one more card: worldState.agenda mtg_0_0 (a call from Iran: speaker, quote, options). Month rules S1 keep at most one more new card; month 1 under those rules would send it to a deputy (no stack in month 1), so the build shows two cards in month 1. Kept here to show how the third card is staged from month 2.',
    staff: 'The rest of the calendar, folded: "Your ministers take 3 more · Free" (the approveAll term). Each meeting goes to a minister on its free answer (month rules: month 1 has no stack, every default free). Left alone it costs nothing; where capital runs short the ministers take the free answer and the stack says so in a sentence (the design review 4.5). Proposed words for the four deputy answers (owed by the content consultant): no "handled", no "Let them handle it". The results here were computed with the ministers taking every meeting.',
    plan: 'What will happen: one row per card (your pick, or what happens if you leave it), the stack row, the capital line (lib/agenda, lib/budget). Nothing is sent before Execute.',
    execute: 'Execute: POST /turn with each card\'s answer, the default where you left it (the design review 4.2), and playerActions. The prototype shows the real /turn response for this exact path, precomputed for all 36 paths (seed 4242).',
    lead: 'The result leads with your own move (month rule R1, turnReport.yourMove): one plain line in the past tense, then the status in words, then one figure, then the voice. The headline uses "the President", the name the month used (the engine\'s headline says "Trump decides": a chronicle wording change, B4).',
    figure: 'The figures, one tap away ("All the figures"): turnReport.deltas, yourView, wars, tension, score, each fact once, whole numbers rounded to the nearest, the change as the difference of the shown figures. Approval\'s split into your choices and the rest is labelled "about". On the card, one figure per fact.',
    others: 'Who acted, one word each: "You" or "Minister" (turnReport.decisions[].attended, orders[]). The status is a word of its own (Done), not a who. The engine\'s "handled by your staff" headline is replaced by plain words (B4).',
    goalsAfter: 'Goals after the month: objectiveStatus[] of the /turn response, as cards, with the reason for any "Not yet".',
    landed: 'Where your answers landed: the same chart, the lines now solid, the chips only what happened ("−100 → −92"), never a second figure (the design review 4.1). Kept from the desk direction\'s last map.',
    next: 'Next month: pendingDecisions of the /turn response and worldState.politicalCapital after the turn (left + income, cap 6).',
    paper: 'The paper: newspaper[] of the /turn response (K-2). Two war reports are held back and marked: the engine printed "United States gains the upper hand in the air war" and "Iran gains the upper hand in the air war" in the same month, a month of talks with no strike (a chronicle wording change, B4). The lead uses "the President".',
    front: 'The front: turnReport.wars[] (frontBefore, frontAfter) for the war with Iran, explained in place. No change.',
    relations: 'Home: the changes at home (approval, mobilization) for the answer in view. Interface only.',
    keys: 'Keyboard (key caps shown only with a mouse or trackpad, or once a key is pressed; never on a touch screen): 1 to 3 choose, J and K move on and back, B opens the background, Esc closes. Focus starts on the first answer of each card (layout 3.3); a choice moves it to Next, never to Execute.',
    motion: 'Motion: DUR and EASE of ui/src/lib/motion.ts, transform and opacity only, every motion at or under 300 ms (the camera 280, the seal flight 280, a stamp 220), any press or key finishes it, reduced motion gives fades only, scene loops hold after 15 s idle. Nothing advances by itself.',
  };

  window.WCM = {
    F: F, NAMES: NAMES, SHORT: SHORT, DUR: DUR, EASE: EASE, params: params, reduced: reduced, anim: anim, wave: wave, fly: fly, skipAll: skipAll,
    num: num, signed: signed, poss: poss, pct: pct, delta: delta, change: change, sgn: sgn, effectRows: effectRows, people: people, TERMS: TERMS, words: words,
    SUBJECTS: SUBJECTS, DEFAULTS: DEFAULTS, state: state, option: option, options: options, crisisOpt: crisisOpt, moveCard: moveCard, callOpt: callOpt,
    staffRows: staffRows, capital: capital, affordable: affordable, fixFor: fixFor, choose: choose, reset: reset, staffPicks: staffPicks, goalsThatPay: goalsThatPay,
    result: result, resultKey: resultKey, sceneFor: sceneFor, stampWord: stampWord, NOTES: NOTES,
    notesOn: params.get('notes') === '1' || location.hash === '#notes',
  };
})();
