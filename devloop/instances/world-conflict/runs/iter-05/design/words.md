# Iteration 5 Design: the words of the new month, and recent history kept small

Hana, content consultant, Design stage, work package P5-4. Base: `dev` at 384d97f. Read for it: the lead's goals as set after the forecast, the advocate's forecast and the architect's plan (`advocate-forecast.md`, `architecture.md`), the content guideline, the glossary (`ui/src/lib/glossary.ts`, `glossary.md`), the baseline notes of Salma, Ruth, Priya, Marcus and Maya, the 112 scripted situations, the generated crises, openings and meetings in `src/core`, and the owner's words on recent history (D-118, D-119, D-120). No product code changes here.

The data file beside this one, `ask-lines.json`, holds the ask line of every decision the player can meet: 112 scripted, 45 generated crises, 7 opening shapes, 33 meeting lines, each with the background sentence it comes from and, where a fact is wrong or stale at the situation's month, a flag.

This is words, not a screen: it needs no prototype of its own (design guideline). The words go into the prototypes of the art director and the UX designer and are read against them in the design review.

**Assumptions about the other designers' answers (marked A1 to A4; the lead reconciles):**
- A1 (game designer): a month is a short sequence of staged scenes, one decision each: the big crisis, the mission move, at most one more card that is new, the rest folded in a stack the ministers handle (D-126, the goals as set).
- A2 (UX designer): the background sits behind one visible control in the same place on every scene, and each answer has its own one-tap "more".
- A3 (art director): each scene has a picture with a lower third, as the scene art has today (`SceneFrame`).
- A4 (architect, section 8.3): the engine carries an optional `ask` on each decision and the interface falls back to the title when it is missing.

## 1. What the words must fix, in the customers' words

- **Too much text at once** (the owner, Dec 23): one decision card shows about twenty separate pieces of text (architecture 2.2). An average scripted situation brings 147 authored words (headline 9, event text 42, situation 48, three answers of 16) before the interface adds its own.
- **Say what is asked** (Maya): "say in the first line of each crisis what I am being asked, in plain words." Today the first line is the situation's first sentence, and 49 of the 112 first sentences are longer than 16 words, so the guided level cuts them with an ellipsis.
- **Never cut a sentence** (Salma): "Crisis texts are cut with three dots in the middle of the sentence I must choose on, and I cannot open them."
- **More background, not less** (Ruth): "two or three sentences of real background on every crisis screen", and on a treaty, its terms. She found "What is going on here?" only after she had finished.
- **Which goals, by name** (Priya): answers say "Mixed: hurts 1 goal, helps 1" and not which.
- **Plain words** (Salma, a second-language reader): goals and answers built on sayings ("Khartoum's army leans on you", "work the Quad", "Print and wait") and capitals used for governments ("Cairo is Port Sudan's first call").
- **The facts of her region right** (Salma): "After the first of these I trusted the rest less, also the good cards."
- **Calls that say what the caller wants** (Ruth, Marcus, Maya): "phone calls from eight leaders that all had the same three answers and never said what the caller wanted."
- **The player's own move first** on the result (Leo, Noah, Ruth: "tell me on the first result card what became of my own peace offers").

## 2. The words of a staged scene

What shows at once, and what is one tap away. Lengths are in words; a figure with its unit counts as one word, the ◆ and its number as one.

| Element | Shows | Source | Length | Rule |
|---|---|---|---|---|
| Kicker | at once | interface | 2 to 5 | The scene's kind and the country it is about: "Crisis · Iran", "Urgent crisis · Sudan", "Phone call · France", "Your mission", "Your call · Crisis · Iran". Urgency is a word, never a colour alone (Victor). Today's "A call on the secure line" becomes "Phone call · {country}" ("Secure line" in a war). |
| Month | at once, on the picture | interface | 2 | The month the scene happens in: "January 2027". It grounds the facts in their date (Marcus, Salma). |
| Title | at once | engine | 1 to 6 | The authored title, kept: "The signing table", "The manpower wall" are praised (keep list). All 112 scripted titles already fit (longest 6). |
| **Ask line** | at once, the largest text after the title | engine `ask` (A4) | 5 to 14, aim 12 | One plain question to the player: what is being asked. Section 3. |
| Answer label | at once, on each answer | engine | 2 to 6 | A plain action, verb first: "Sign the ceasefire", "Close the border". No saying, no capital for a government. Five scripted labels are longer than 6 words and about ten are sayings (section 5). |
| Cost | at once, on each answer | engine and `lib/budget.ts` | 1 | "◆ 2" with the glossary's diamond, on the answer itself (C3). A free answer shows nothing. An answer the player cannot pay says why in at most 8 words: "Needs ◆ 2, you have ◆ 1" (K-7). |
| Help-and-hurt line | at once, on each answer | `missionImpact` | at most 10 | "Helps: {goal}. Hurts: {goal}." with goals by their short names; a third goal adds "+1 more" and opens the list. Never a count without names (Priya). An answer that touches no goal shows its strongest effect in words: "Approval up a lot". |
| Recommended tag | at once, on one answer | glossary `staffPick` | 2 to 4 | "Recommended by Foreign Minister" (glossary, K-17). The adviser's sentence is one tap away on the answer. |
| Skip card | at once, last | interface | at most 10 | "Skip: your ministers answer {label}." For a call that is the player's: "No answer: {what leaving it does}." |
| Answer "more" | one tap on the answer | engine | as authored | The answer's description in full, its sizes (the figures, "How much?"), who backs it and why, its block reason. Figures stay figures: a gauge carries the number, never replaces it (Dan, Marcus). |
| **Background** | one tap, same place on every scene (A2) | engine and codex | as authored, whole sentences | In this order: the headline; the event text; the situation (the choice explained); the names in it, each with its codex line; "How it got here"; for an agreement, its terms as a short list (Ruth: the free zone, the salaries deal, the Qatari text, the signing table). |

**At once, a scene shows about 60 words** at 1920 (kicker 4, month 2, title 3, ask 11, three answers of label 4, help line 8 and cost 1, a skip line 8), and about 45 on a phone or at 720x450, where the help line folds to the goal names and the skip line to its first four words. The ask line and the labels never fold. Everything else that is true today stays, one tap away; nothing is deleted.

**Never cut a sentence.** A sentence shows whole or not at all: no ellipsis inside a sentence anywhere in the month (Salma). The guided level's 16-word lede (`guideLede`) is replaced by the ask line, which is short by rule, and the full situation sits in Background. A paragraph in Background is at most three sentences; a longer situation is split at a sentence, never cut.

**The other scenes of the month (A1):**
- Month 1 intro: at most 14 words, once: "Three things this month. Answer each, or let your ministers." The count is the scenes, not every item.
- The mission move: kicker "Your mission", the ask "Your goal: {goal short name}. Which order do you give?" (at most 14), the order cards with their cost.
- The one more card: its own kind's kicker, and its ask like any other.
- The folded stack: one line, at most 8 words: "4 more handled by your ministers · ◆ 0". Opening it lists each item by its title and the answer the ministers give.
- The calendar, where its limit bites (W-6, Dan): "Your calendar is full: 3 of 3 meetings" (glossary `meetings` compact form), shown before the player chooses, never as a grey answer with no reason (Maya's quit point).

**The result card, led by the player's own move:**

| Line | Length | Rule |
|---|---|---|
| Your move | at most 8 | Past tense, starting "You": "You signed the ceasefire.", "You stormed Perim." It is the player's own biggest decision of the month, hit or miss (`report.yourMove`), never a front or a foreign move. |
| Its outcome | 1 to 2, then at most 12 | The status word from `lib/outcome.ts` (Done, Partly done, Failed, Refused, No effect), then the engine's reason in one sentence. A cost is not a failure. |
| One figure | 3 to 6 | One figure per fact, from the one formatter (C5): "Approval 50% → 57%". The same fact never shows a second figure on the card, in the paper or on the mission line. |
| Its goal | at most 8 | "Helps: Sudan's state survives" by the goal's short name. |
| One voice | at most 20 | One quote from the street or a leader, about this move. |
| The world's reply | at most 2 lines of 14 | Who did what in answer, each line naming who: "Russia accepted the ceasefire." |

Everything else of the month stays behind "See everything", as now; the paper stays dark text on a pale page (K-2, Victor).

## 3. The ask line

**What it is.** One sentence, a question to the player, that says what is being asked of them now. It replaces the situation's first sentence at the top of the scene; the situation itself moves whole into Background.

**Rules.**
1. **One question, to "you"**, ending in a question mark. 5 to 14 words, aim 12. The drafted median is 10, the longest 13.
2. **Say the choice, not the outcome.** It names what is being decided ("Do you sign a ceasefire on the current front line?"), never what an answer will do, and it favours no answer. It may name two poles when that is the decision ("Do you fight for Mokha, or fall back to the mountains?"), never all the answers: they are right below.
3. **One short lead clause when the event is needed to understand the question**, then a colon: "Saudi troops tell your soldiers to leave Socotra: do you go?" One clause, no second sentence.
4. **Countries by their name, not their capital.** "The United States", "Saudi Arabia", "the UAE", never "Washington", "Riyadh", "Abu Dhabi" for a government (Salma). People by the name the news uses ("Machado", "Xi").
5. **Plain words.** No sayings ("lean on", "work the Quad", "ride it out", "red line"), no jargon or abbreviation the codex does not explain in place (IRGC, STC, EDCA, VLCC, DGMO stay in Background with their codex line); UN, US, NATO and RSF are known.
6. **Hedge what is contested, as the background does.** "A UN report links RSF weapons to the UAE" (the UAE denies it); "Rumours say the Supreme Leader is ill".
7. **Digits for numbers**, and a number only when it is the subject: "Do you lower the draft age to 23, or find another way?"
8. **The glossary's words** (one word per concept); no em or en dashes.
9. **Generated asks carry the template's own variables** in braces ("{rival} is close to a bomb: how do you stop it?"), filled with `withArticle()` and `possessive()` as the titles are.
10. **A call's ask says what the caller wants**, one ask per line the caller can say: "{leader} wants your vote at the UN: do you promise it?" This is the words' half of "calls that differ"; which calls come is the game designer's.

**Before and after** (the ask replaces the first line shown):

| Situation | First line today | Ask line |
|---|---|---|
| The free economic zone (Ukraine, month 1) | "Washington wants an answer before the new Congress sits in January." | Do you accept a demilitarised zone in the rest of Donetsk? |
| The empty canal (Egypt) | "Cutting subsidies unlocks the IMF and risks bread riots in a country that remembers 1977 and 2011." | Canal money has collapsed: how do you pay the bills? |
| The signing table (Ukraine) | "Sign and the guns may fall silent with a fifth of your country behind the line and your guarantees in an unwritten annex." | Do you sign a ceasefire on the current front line? (Background opens on the terms.) |
| Phone call, a friendly leader | "Our parliament wants a sign that your commitment is real." | {leader} asks for a public sign of support: do you give it? |
| Refugees (generated) | "War in {source} has sent hundreds of thousands fleeing toward your borders." | Refugees from {source} reach your border: do you let them in? |

**How Build applies it** (`ask-lines.json`, field `apply`): the month's rules package adds an optional `ask` to the scripted crisis schema and to the pending decision, copies each scripted ask into its flashpoint file by `templateId`, and sets the generated, opening and meeting asks in code beside their titles. Text only: no draw from the generator changes. The interface shows `ask` and falls back to the title on older saves. A data check holds every ask to rules 1 and 8 (length, question mark, no dash) and to the glossary test.

**What I could not draft:** none of the 112 scripted situations is without an ask. The three outcome-only templates (the rescue's result, the hostage talks, the second wave) have no decision and need none. Two meeting lines ask for something the answers do not offer ("Shall we put that on paper?" is answered with trade deal options): the ask says what the caller wants and the note asks the game designer to match the answers.

## 4. The facts check

**How.** Each scripted situation was read as of its own month (the flashpoint's date plus its turn: November 2026 to September 2027), against the flashpoint's hook and sources, the content guideline, my own knowledge to mid 2026, and a news search for the later claims I could test (the midterms, the Red Sea, Ukraine's front, the Beijing summit, Brazil). Generated crises and meetings were read for the worlds they reach. What is listed here is not fixed: the fixes belong to the month's rules package or to the next history update, each with a guard (content guideline, "Review").

**Wrong or stale in the November 2026 world** (flagged in `ask-lines.json`, recorded as findings):

| Where | What is wrong | As of |
|---|---|---|
| Caracas After Maduro, "Machado comes home" | Says Machado won the 2024 election "by most independent counts". She was barred from running; her stand-in, Edmundo González, won by the opposition's tallies. | always |
| Bab al-Mandab Burning, month 1 for Yemen and Saudi Arabia; the 2026 briefing's Red Sea line | The government is "within artillery range of Mokha" with the Houthis holding it. Reports had the government retaking Mokha on 5 October and, by 15 to 17 November, leaving the strait area to defend Aden as the Houthis advanced (reports not independently confirmed). | November 2026 |
| Ceasefire or Collapse, "A guarantee on paper" and "The guarantee" | Withdrawn in Build: the line is right. The coalition of the willing met in Berlin on 19 November 2026, where Kushner said Moscow was comfortable with an "Article 5-like" guarantee (Al Jazeera, 20 November 2026); this flag had confused it with the Berlin talks of December 2025. | checked |
| Hormuz Convoy, "The bazaar strikes" | "The rial collapses past a million to the dollar": it passed a million in spring 2025 and stood near 1.4 million in January 2026. | late 2026 |
| Refugees (generated), Egypt | "Refugees from Israel": the card names the state at war, not the people fleeing, with no word of Gaza or Palestinians; one answer pays another country to take them (Salma, months 2 and 11). | 2026 |
| Rafah: who gets through (generated), Egypt | The decision's countries include the Palestinian seat, named "West Bank" on the map and in the kicker: Rafah is in Gaza (Salma). | always |
| Phone call, a hostile leader | "Your speeches and your sanctions" from a leader the player never sanctioned: Abiy Ahmed to Egypt, while the quarrel is the dam (Salma). | any |
| Phone call, a friendly leader | "Our parliament wants a sign" from rulers with no elected parliament: Mohammed bin Salman (Salma), the Soviet General Secretary in 1990. | any |
| Incident (generated) | A drone from a landlocked rival with no shared border reaches "the edge of your airspace" (Ethiopia to Egypt, Sudan between them). | any |

Checked and right: the Democratic Senate from January (the 3 November 2026 midterms), Russia's net gains of about 100 km² in 2026 (ISW), Mokha taken by the Houthis on 10 September, the May 2026 Beijing summit, China's January 2026 dual-use export ban on Japan, the investigations of He Weidong and Zhang Youxia, Munir as Chief of Defence Forces, Ras El-Hekma in 2024, the islands claimed by the UAE since 1971, Lula's runoff win of 25 October.

Style, not fact: the flashpoint files use en dashes ("Saudi (en dash) Emirati", "US (en dash) Japanese"); the game's own test checks only em dashes. The data file quotes them as hyphens.

**1990 with 2026 facts** (the open serious finding on the 1990 world, listed and not fixed; these add to what Marcus and Sam found):
- `gaza_crossings` reaches 1990 when Gaza's humanitarian level passes 55 (it starts at 45): famine warnings, "the Gaza plan" (2025), crowds of the wounded at Rafah.
- The Gaza and West Bank staff meeting offers outsiders "Back the stabilization force" (a 2025 idea) in any year, and gives the Palestinian seat the Palestinian Authority's police and donors (the Authority exists from 1994; in 1990 the seat is the PLO's chairman).
- `westbank_raid` offers the Palestinian seat "Suspend security coordination" (coordination began after Oslo); `pa_gaza_role` speaks of "your Authority".
- `trade_offer` has no camp rule (the pact offer has one): the Soviet Union offers the United States "ports, railways and market access" (Marcus).
- `deal_strings` asks for a naval base whoever is the stronger power: Japan asks for a base on American soil (Marcus).
- `shock_pandemic` words its situation for the era but keeps the answer "Lock the country down".
- The call line "Our parliament" from one-party states.
- **Debt figures**: 39 of 41 countries in 1990 and all 41 in 1960 carry their 2026 debt ratio, because the era files set no `debtGdpRatio` (the United States shows 123% in 1990; its federal debt was about half that). Recorded as its own finding, since it reaches 1960 too.

## 5. Plain labels and goal names (content for Build, by the rules above)

The ask line is drafted; labels and goal names are not rewritten here. The month's rules package applies the rule, and I review the result before it merges.

**Labels longer than 6 words** (five): "Take the words, fight for the teeth" (Take the words now, talk terms later), "Europe guarantees, America backs it from offshore" (Europe guarantees, America backs it), "Settle it with Moscow over Europe's head" (Settle it with Russia alone), "Sue at the ICJ, shout at the UN" (Take the UAE to court), "Go to the World Bank and The Hague" (Go to court under the treaty).

**Labels that are sayings**, with a plain form: "Print and wait" (Print money and wait), "Print and pretend" (Print money), "Stay out; work the Quad" (Stay out, work through the Quad), "Ride it out" (Wait it out), "Swallow it" (Accept it quietly), "Let the proxies talk" (Let your allies strike), "A general, a camera, a commission" (Promise an inquiry), "Neither East nor West" (Refuse China's deal), "Hold the indictments over them" (Use the charges as pressure).

**Goal short names** (the `short` field each objective may carry): at most 6 words, a plain subject and verb, no saying, no capital for a government. Twenty labels are over 5 words today, and several are sayings: "Khartoum's army leans on you" (Sudan's army trusts you), "Cairo is Port Sudan's first call" (Sudan's army turns to you first), "Bread on the table" (Approval 45% or more), "The Axis keeps faith with you" (Iran stays your ally), "Riyadh still calls you an ally" (Saudi Arabia stays an ally), "A door left open in Tehran" (Talks with Iran stay possible).

**New words for the glossary** (they land in the month's rules package's first commit, as the architect's rule says): **Background**, the one-tap layer of a scene (definition: "What happened, who is involved and what is at stake, in full."; banned as its label: "More", "Details", "Read more"). The title screen keeps its praised "What is going on here?", which is about the world, not one decision. "Ask" is a field name, not a player word.

## 6. Recent history, kept small

**The owner's words** (Dec 21, recorded as D-118 and D-119): "Priority is to get us on track, also have in plan to add recent history and more recent event to play. We should have an establish workflow to do that at a cadence." D-119 expects the first recent events to play and a workflow at a regular cadence, written into the game's process, "with sources, an accuracy and sensitivity review, and a balance run for each new event; the owner confirms the cadence in the brief." D-120 kept "the era facts, events as data and the first history update" in this iteration; the goals as set keep C6 small.

**What exists.** The world scan (`npm run world:scan`, review, `npm run world:apply`) proposes history lines, leader changes, briefing lines and flashpoint drafts for the 2026 world, a person approving each; it has never been run into the data (`data/world-scan/proposals` holds only its README). It has no cut-off date, no second source rule, no sensitivity review and no owner of its run (open finding). The January 2025 world has no event to play (open finding), and a flashpoint cannot change leaders at its own date (open finding).

### 6.1 The first events (three)

A recent event to play is a **dated event**: one decision card, written like a scripted situation, that comes up in an open world (One Term or Legacy) in its real month, for the seats it concerns, unless the player's world has already moved past it (the war it needs has ended). It carries an ask line, its background, two or more sources and a "what really happened" row.

| Event | World and month | Seats | The ask | Facts it rests on |
|---|---|---|---|---|
| The road to Aden | 2026, November (month 0) | Saudi Arabia, the UAE, Yemen (needs the Saudi and Yemeni war still on) | Saudi Arabia: "Aden may fall: how far do you go to hold it?"; the UAE: "Do you send the southern fighters to defend Aden?"; Yemen: "Do you push on to Aden, or talk through Oman?" | Government forces left Dhubab and the strait area on 15 and 16 November to defend Aden; the Houthis claimed the evacuated areas and advanced to about 60 to 70 km from Aden (Al Jazeera 16, 17 and 29 November 2026; Reuters and Xinhua as relayed). It also corrects the stale first month of Bab al-Mandab. |
| A Democratic Senate | 2026, January 2027 (month 2) | the United States | "The new Senate wants a vote on the Iran war: do you ask for one?" | Democrats won the Senate in the 3 November 2026 midterms, AP projection, a net gain of about four seats (Scripps, The Hill, Al Jazeera); the new Congress sits on 3 January 2027. The Senate's demand is the game's question, not a claim. |
| Operation Sindoor | January 2025 world, April 2025 (month 3) | India, Pakistan | India: "26 people were killed at Pahalgam: how do you answer?"; Pakistan: "India blames you for Pahalgam: how do you prepare?" | The Pahalgam attack of 22 April 2025 and India's strikes of 7 May; a ceasefire on 10 May (the codex already tells it, with sources). The leaders of both seats are those of January 2025, so the leaders fault does not bite. It is the first closed event of 2025 made playable. |

Two more wait for the second run, to keep this one small: the Gaza ceasefire of October 2025 and the Alaska summit of August 2025 in the 2025 world (the seats they concern keep their January 2025 leaders). Brazil's contested result is a briefing line, not a card: Flávio Bolsonaro dropped his bid to annul the 25 October runoff the next day and turned to court complaints.

### 6.2 The workflow, at a cadence

One **history update** per iteration, owned by the content consultant, at most three new events each time, plus an out-of-cycle run when a game country's leader changes or a war in the game starts or ends. **The cadence is the owner's to confirm** (D-119): proposed as once per iteration, about every two weeks, written into the iteration's Plan as a work package.

1. **Cut-off.** Facts dated at least 7 days before the run, so they have settled; anything still disputed enters hedged ("reportedly") or waits.
2. **Scan.** `npm run world:scan` (or `--input` with pasted headlines) writes the proposal; the consultant picks at most three events, preferring those in a world and month the game already has, with seats that exist in that era.
3. **Write.** Each event: the card (title, ask line, answers with plain labels, background whole), the briefing line, the history line on each country, the codex entry (sources, `asOf`, `valid` range) and the "what really happened" row with its sources. The words rules of this document apply.
4. **Two sources.** Every name, date, place and count has two independent sources; a contested claim is attributed, never stated.
5. **Sensitivity review.** The checklist: victims named as people ("Palestinians from Gaza", never "refugees from Israel"); no side gets a cartoon villain's voice; every answer is one a serious person could argue for; nothing glorifies an atrocity; a reader from the region reads the card before it ships (Salma's ask), in this loop a customer of that region in the next round, and the consultant's note says so until then.
6. **Balance.** `npm run sim` on each seat that gets the event (12 games, 36 near a band edge); the bands hold.
7. **Guard.** Each event's facts go into a data check (as the flashpoint facts test does), so a later edit that breaks one goes red.
8. **Ship.** The events land on `dev` in the iteration's release with the rest; the work package records the proposal file and the review note as evidence. A fact found wrong later is a finding with a guard (content guideline).

### 6.3 What Build needs this iteration

- **Schema** (the month's rules package, in its first commit): a dated event is the scripted crisis shape plus `id`, `date` (year and month), `seats`, `sources` (two or more) and `reality` (text and sources), in `data/events/<scenario>.json`. Optional fields only, so nothing old breaks.
- **Loader** (about 20 lines, same package): when an open-world game starts, its scenario's events for the player's seat are added to the director's schedule at the month they fall in, as a flashpoint's scripted crises are today (`data-loader.ts`, the flashpoint branch). The director already skips an item whose `requiresWar` has ended. No draw from the generator, so determinism holds.
- **Replay**: the event ids scheduled at the start go into the record's origin (or under the rules version the architect adds), so branching an old save never picks up events added later.
- **Data** (the content consultant's own files, per the architect's split): `data/events/2026.json` and `data/events/2025.json` with the three events, written in Build after this design is agreed; the Bab al-Mandab month 1 and the Red Sea briefing line corrected in the same change.
- **Checks**: the schema and facts data check (two sources, a date inside the world's window, seats that are states in that era, an ask that keeps the rules); the determinism spec unchanged and green; the harness on the receiving seats; the benchmarks regenerated if a benchmark game meets an event.
- **Not this iteration**: showing the "what really happened" row on a One Term's end (the truth page is a flashpoint's today), and the flashpoint leaders fault. Both go to the next Plan with their findings.

## 7. Keep list rows this touches

- K-5 helps and hurts on the answers: **kept and extended**, the goals by name.
- K-18 the briefing: **moved on purpose**, one tap away in the same place on every scene, the full situation never cut.
- K-17 one-tap recommended: **kept**; the adviser's sentence moves to the answer's "more".
- K-16 your call: **kept** as the kicker's first word.
- K-1 the result card: **changed on purpose**, led by the player's own move; its one big figure kept.
- K-2 the paper and K-14 the truth table: **kept**; recent events add their own reality rows.
- K-25 era-correct worlds: **at risk** until the 1990 list above is fixed; recent events are dated so they never reach the wrong era.
- W-6 the calendar: **kept** as a line shown before the limit bites.
- W-10 large legible text: the ask line is the largest text after the title.
- The first card of each month, the signing table, leaders calling with different lines: **kept**; the calls' asks make the lines differ in what they ask.
