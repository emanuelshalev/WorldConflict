# The month as staged scenes: two directions

Art director, iteration 5 Design. Two clickable mockups of the same real month: Hormuz Convoy, the United States, seed 4242. Each plays the opening, the crisis "The January clock" with its three answers, the mission move, one more card (the secure line from Tehran), Execute, and the result led by the player's own move. Every figure comes from the game: the month payload and the real `/turn` response of each of the 36 paths through the month, computed in process with the algorithmic engine. Open `direction-a/index.html` or `direction-b/index.html` from any static server. The Notes button in the state band (in the step row on the phone), or `#notes` at the end of the link, opens the notes view, which names the data or the engine change behind every element and numbers each element on screen.

## A, the Situation Room desk

The month arrives as a dossier on a lamp-lit desk. Cream paper and ink, a flash cable for the opening, the crisis as a document with a photo of the scene and a folded paper map, each answer an index card with its wax-seal cost, helps and hurts, and a "How much?" back. The pencilled default is drawn in pencil; your pick gets the YOUR PICK rubber stamp; the out tray on the right is what will happen. Political capital is a tray of wax seals with its figure ("2 of 6 (1 placed)"). The result is a big photo with the DONE stamp and the reaction, beside a morning brief with the figures, the other moves and a map of where the answer landed. Tactile, slow to read, close to the praised result card and newspaper.

## B, the Atlas

The month is played on a night chart of the Gulf that fills the screen. The camera flies from the world to the Gulf as the month opens; tonight's event is a pulsing pin with a callout. The decision docks beside the chart as a glass panel with a live feed (the game's scene for the answer you are looking at) and route cards. Every answer draws its own marks on the chart: the strike arc to Bandar Abbas, the escorted convoy through the strait, the dotted channel from Muscat to Tehran, the secure line from Washington, with chips for the countries its effects name and the engine's sizes. Dashed is pencilled in, solid is your pick, the same numbers 1, 2, 3 on the route bar, the chart and the plan. Capital is a row of amber diamonds with its figure; approval is a gauge with its figure and the mission's 56% mark. After Execute the lines turn solid and the chips show the real results (Iran's view −100 → −91.2, the front 58 → 62).

## The agreed prototype: B, revised after the concept test

Sam (1920x1080), Olivia (390x844 phone) and Ruth (1024x768 tablet) all chose B. `direction-b/` is now the agreed prototype; A stays as it was, for reference. What changed, with the reason:

- **The decision is a paper sheet on the chart.** A's craft moved into B's panel: paper texture, Instrument Serif titles, Newsreader body, larger type (17 px base, answer labels 18 px), the YOUR PICK rubber stamp in its own row so it never covers text, and the order slip on paper too. The chart stays night blue and takes the picture slot at every size (the design review 4.4); the game's scene for the card sits beside its title as a small print with a night grade, so no picture looks borrowed.
- **Month 1 opens on the briefing** (K-18): the mission, one goal sentence and the goals as tidy cards on one screen, then **Take office**. The opening event is the pin on the chart; its text is in the crisis's Background (the design review 4.20).
- **Three cards and a folded stack.** The crisis, Your first move (two order cards from the engine's move call, with "If you leave it: no order this month" under them, no Hold card), and the call from Iran's Supreme Leader as the one more card. The other three meetings fold into "Your ministers take 3 more · Free". Month 1 under the month rules would send the call to a minister too; it is kept here to show how the third card is staged from month 2.
- **The default and the recommendation are two things.** The default carries "If you leave it" on its own card (the crisis: More escorts, no strikes; the call: the foreign ministry), the recommended answer carries "Recommended by your Chief of Staff" (or Foreign Minister); one card may carry both. No "Staff pick" anywhere (the glossary bans it). "Choose all recommended (3) · ◆ 2" shows its cost before the press.
- **Free in words, every default free.** The results were recomputed with the game's own routes: 36 real `/turn` results, now with the three other meetings left to the ministers.
- **Capital in plain words.** The PLACEHOLDER is gone: "Meet a goal: +1 (2 goals still pay)", the first month each goal is met, once per goal, with next month's capital, under the cap of 6. Goals that still pay wear "+1 ◆". The ledger reads You have / Your picks spend / Left at Execute / Next month, nothing clipped. When capital runs short the stack says so in a sentence ("Short of capital: they take the free answer on the UAE visit"), and an answer the bank cannot pay shows "Needs ◆ n more" with a fix button on the card.
- **Whole numbers, rounded to the nearest** (the design review 4.1, which replaced the earlier round-down): approval 41.72 shows 42%; a change is the difference of the two figures shown. Before Execute a chip says "about +8"; after Execute a chip says only what happened ("Iran's view −100 → −91").
- **The result, led by your move**: one big line in the past tense ("You answered Iran quietly, through Oman."), the status in words with its cost ("Done, at a cost: approval about −5 from this answer"), one big figure (the month's end value, the same as the chart), the leader's voice, the world's reply, and the mission line with its reason. A peace pick that is going well reads "Not yet: the war is still on. It counts at the end of the game", never a bare OFF TRACK. Who acted is one word: You or Minister. The headline says "the President", as the month did. Everything else is behind "All the figures"; the chart above is titled "Where your answers landed".
- **Names and terms in place**: a leader always with the country ("Britain's Prime Minister, Andy Burnham"); IRGC, Mobilization, the front, Score, World tension and a country's view explained where they appear; countries named, not their capitals ("Reply through Oman").
- **The chart**: lines from the United States enter from the chart's western edge (the court line to the UAE over Saudi Arabia, the secure line from Tehran to the western edge), never from the inset across Iran; every label and chip is placed and then moved until none overlaps; the camera frames a tighter box when the free chart area is narrow (1024 wide).
- **Art**: the game has no naval scene, so "More escorts, no strikes" shows my own sketch of a night escort, marked "New scene to build" (a `naval_escort` kind for B2), never the deployment scene's tanks.
- **"How much?"** opens beside the sheet (over the chart column at 720x450, inline on the phone, kept clear of the bottom bar), so the picture and the "If you leave it" mark never move. From 1800 by 1000 the description and the sizes show on the card itself.
- **Background** is one tap under the ask on every scene and opens over the chart, never over the answers: at 1024x768, 1366x768 and 1440x900 it fills the free chart area between the sheet and the order slip on the side away from the sheet; at 1920x1080 the same, up to 36 rem; at 3440x1440 a column of its own; at 720x450 over the 240 px chart column; on the phone a sheet from the bottom. It stays open on later scenes until closed.
- **Sizes**: at 1024x768 the band never overlaps (short role, no "on track" words), the step strip has short named steps that are never truncated, Execute is always visible at the foot of the order slip. At 720x450 there is one pinned line, the chart is a 240 px column, and the step strip sits in the page flow with Execute as its last step. The phone fits the decision with no scroll at 390x844: one pinned line, the 186 px chart band, the sheet, one pinned button ("Next: Your first move", then Execute).
- **Keys and focus**: focus starts on each card's first answer; a choice moves it to Next, on the last card to the plan's heading, never to Execute. Key caps show only with a mouse or trackpad, or once a key is pressed; never on touch.
- **Motion**: every motion at or under 300 ms, the camera flight 280 ms (DUR.move), skippable by any press or key, off with reduced motion.
- **Content that broke trust**, marked in the notes view: the war call's "Demand a full withdrawal" is shown as the proposed "Demand they stop first: no talks until the attacks on shipping stop"; the paper's "United States gains the upper hand in the air war" in a month you kept the pause reads "The war with Iran grinds on while the President keeps the pause", with a "Proposed wording" tag; "What really happened" sits beside the lead story.
- **A Term month** (48 months) is shown as a sample band in the notes view, with what differs.
- **Addresses for review and the audit**: `#crisis`, `#crisis+bg`, `#crisis+how`, `#move`, `#call`, `#result`.

The design system of B (colours, type, spacing, radius, shadows, motion, words and five components with previews) is a Design System artifact, "The Atlas"; its source is in `direction-b/design-system/` for the build to turn into the game's stylesheet.

## What both keep from the keep list

- K-1 and K-6: the result leads with the scene of the answer you chose, the stamp, the headline and the leader's quote.
- K-2: the World Chronicle front page, one tap from the result.
- K-5, K-16 and W-4: helps and hurts on every answer, who backs it, the advisers who disagree, "How much?" with the engine's sizes.
- K-7: an answer you cannot pay for says why ("Needs 1 political capital, you have 0 left").
- K-10 and K-15: the five goals with now and need; every figure before and after, approval split into your choices and the rest.
- K-11: A keeps the rubber stamps; B keeps the words as a badge and the DONE stamp on the result.
- K-17: every subject starts from its default, "Choose all recommended (3)" is one tap, Execute runs the rest.
- K-18: "The full story" (the flashpoint's hook, tonight's event, the choice in full) one tap from the crisis.
- K-19: the game's own scene art on the crisis and on each answer (A in the photo, B in the live feed).
- W-6: the calendar, three meetings, taking the call sends the UAE visit to your foreign minister.
- W-10: no timers, large text, every target is a button.
- B also leans on K-9 and W-2: the map shows what each choice moves, more characterful than text cards.

## Risks

- Victor (720x450, keyboard). Both put the three answers in the first view at 720x450 and pass the layout audit there with no page scroll. Keys 1 to 4 choose, Enter goes on (focus moves to Next, then Execute), B opens the background, Esc closes, focus lands on each step's heading. A hides the photo and the map and keeps a thumbnail; B keeps the chart as a narrow column where labels and chips crowd. In both the result brief scrolls inside its panel at 720x450, with Read the paper and Next month in the bar.
- Maya (motion speed). One lead per step at 280 ms plus a 40 ms wave, transform and opacity only, any press or key finishes it, reduced motion gives 120 ms fades, scene loops hold after 15 s idle. A's stamps overshoot (the game's stamp easing) and may feel bouncy if she picks fast. B's camera flight is 420 ms, once per load; any key skips it.
- Dan and Marcus (figures). One formatter everywhere: at most one decimal, a real minus. Every cost is a number beside its seals or diamonds. B shows two numbers for one thing: the answer's own size before Execute (Iran's view +8) and the real change after (−100 → −91.2). The chips after Execute say before and after to keep them apart; it still needs a test with them. The result card shows the order's change, not its story line, because the story line carries a mid-month approval figure.

## How each scales to the rest of the game

- A: every subject is a document type (flash cable, memo, secure line, morning brief, paper), so any flashpoint and the 12-month game reuse the same few layouts; the art is CSS and the game's scenes, nothing per crisis. Its map exhibit needs the same places list as B. Risk: the desk metaphor carries less well into Map mode and the world drawer.
- B: needs a small data addition, a `places` list per flashpoint (named points with longitude and latitude) and a capital per country, so every mark is data and the same every time. The camera frames a flashpoint from its affected countries. It is a natural home for fronts, Map mode (K-9) and the world drawer (W-5). Risk: crises with no place (a budget, a scandal at home) draw only in the home inset, and the chart is busier on a phone.

## Assumptions and placeholders

Round 1 (A and B as first drawn): the earning rule was a marked PLACEHOLDER, the ask lines were my words, and escort borrowed the deployment scene. All three are settled in the revised B above. What B still assumes:

- The words for the four ministers' answers ("your foreign ministry takes the call", "your Defence Minister runs it", "your foreign minister hosts") are mine, owed by the content consultant; the engine's "Let them handle it" and "handled by your staff" are not shown.
- The "You ..." result lines and "Reply through Oman" are proposed content (a new field per answer, and a label change), marked in the notes view.
- Goals met at the start of the month do not pay; the two goals unmet at the start still pay (the month rules read the goals met at the start of the month).
- The front reads as ground you hold in the war with Iran, above 50 more; the glossary entry is owed for B1.
- New art is my own SVG and CSS: the chart styling, the paper and its texture, the stamps, the secure-line signal and the escort sketch. Real leaders stay silhouettes in the game's scenes.

## Open questions

Answered by the design review and the coordinator: the earning rule, the one more card, the stack when capital is short, the default against the recommendation, whole numbers rounded to the nearest, the phone and 720x450 arrangements, and Background's place at 1024 and 1440.

Still open, for the game designer: the engine's move call proposed two orders in this month, so the mission move shows two cards; should the build always fill three? For the content consultant: the four ministers' answers, and the war call's terms that are true of any war.
