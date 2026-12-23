# The month as staged scenes: two directions

Art director, iteration 5 Design. Two clickable mockups of the same real month: Hormuz Convoy, the United States, seed 4242. Each plays the opening, the crisis "The January clock" with its three answers, the mission move, one more card (the secure line from Tehran), Execute, and the result led by the player's own move. Every figure comes from the game: the month payload and the real `/turn` response of each of the 36 paths through the month, computed in process with the algorithmic engine. Open `direction-a/index.html` or `direction-b/index.html` from any static server. The Notes tab on the right edge (or `#notes` at the end of the link) opens the notes view, which names the data or the engine change behind every element and numbers each element on screen.

## A, the Situation Room desk

The month arrives as a dossier on a lamp-lit desk. Cream paper and ink, a flash cable for the opening, the crisis as a document with a photo of the scene and a folded paper map, each answer an index card with its wax-seal cost, helps and hurts, and a "How much?" back. The pencilled default is drawn in pencil; your pick gets the YOUR PICK rubber stamp; the out tray on the right is what will happen. Political capital is a tray of wax seals with its figure ("2 of 6 (1 placed)"). The result is a big photo with the DONE stamp and the reaction, beside a morning brief with the figures, the other moves and a map of where the answer landed. Tactile, slow to read, close to the praised result card and newspaper.

## B, the Atlas

The month is played on a night chart of the Gulf that fills the screen. The camera flies from the world to the Gulf as the month opens; tonight's event is a pulsing pin with a callout. The decision docks beside the chart as a glass panel with a live feed (the game's scene for the answer you are looking at) and route cards. Every answer draws its own marks on the chart: the strike arc to Bandar Abbas, the escorted convoy through the strait, the dotted channel from Muscat to Tehran, the secure line from Washington, with chips for the countries its effects name and the engine's sizes. Dashed is pencilled in, solid is your pick, the same numbers 1, 2, 3 on the route bar, the chart and the plan. Capital is a row of amber diamonds with its figure; approval is a gauge with its figure and the mission's 56% mark. After Execute the lines turn solid and the chips show the real results (Iran's view −100 → −91.2, the front 58 → 62).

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

- The earning rule is the game designer's, being written now: both pages show it as a marked PLACEHOLDER in "How to get more".
- The ask lines are my placeholder words; the content consultant and the game designer write the real ones (a new optional `ask` field).
- "One more card" is assumed to be the meeting that touches a primary goal this month (Tehran's call here).
- Scenes: the crisis uses the war room (today the game falls back to the chamber for this crisis), escort uses the deployment scene (there is no naval scene), Reply via Muscat uses the ceasefire scene (needs an explicit scene on the option).
- New art is my own SVG and CSS: the desk, the cards, the secure-line pictures, the chart styling. Real leaders stay silhouettes in the game's scenes.

## Open questions

For the game designer: the earning rule; the rule for the one more card; whether staff picks may spend capital when it is short or only take free answers; the defaults (the cabinet's escort, the foreign ministry for the call) and whether taking the call should push the UAE visit or let the player choose which meeting goes.

For the UX designer: one decimal for approval everywhere (39.8%) or whole numbers; the phone (A: the scene as a banner over the title; B: the chart as a band) and whether all answers must be in the phone's first view; 720x450 with the plan hidden and Execute in the bar; how 3440x1440 should read (A adds a map column, B gives the chart the room).
