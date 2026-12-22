# UI references: directions, patterns and measures

Last changed 2026-12-21. Kept by the UX designer, with the art director for the look. A design reference for the month redesign and what follows it, from the UI resources research of 2026-12-21. It is input to Design, not a decision: the owner chooses the direction in Plan or Design. The rules a screen must keep are in [layout.md](layout.md); which outside resource may be used how is in [resources.md](resources.md).

What every direction keeps, because the customers praised it: the result card, the newspaper, the Helps and Hurts tags, the big moments and their scenes, the reason on a blocked order, the stamp, staff picks in one tap, the forecast before you commit.

## Three directions

**A. The briefing folder.** The month arrives as a folder on a dark desk. Each thing is a document at full size (a cable, a call sheet, a staff memo); you answer by stamping it, and the stamped document flies to the out tray, which is what will happen. Small meetings are a stack you flip through. The result is the morning paper with your stamp's consequence as the lead. On a phone it is a carousel with a rack. References: [Papers, Please on phones](https://dukope.com/devlogs/papers-please/mobile), [Suzerain](https://www.suzeraingame.com/), Frostpunk's signature, the [President's Daily Brief](https://www.cia.gov/readingroom/presidents-daily-brief), [Project Linework](https://www.projectlinework.org/), Reigns. Risk: a desk of paper slows an expert; every document needs a plain summary line and a keyboard path.

**B. The situation room, live.** The map is the stage. The globe fills a wide screen and flies to the month's subject; the crisis is a card docked to its country; other countries' intents are arrows and chips on the map; your options preview as marks on the map before you choose. References: [Into the Breach](https://www.gamedeveloper.com/design/-i-into-the-breach-i-dev-on-ui-design-sacrifice-cool-ideas-for-the-sake-of-clarity-every-time-), Slay the Spire's intents, Victoria 3's predictions, DEFCON, the [MapLibre examples](https://www.maplibre.org/maplibre-gl-js/docs/examples). Risk: the map is the weakest surface on a phone and has pointed at the wrong continent before; this direction makes it carry everything, and it needs the engine to say what others intend.

**C. The front page.** The month is a news cycle, led by the scenes and the paper the customers like most. A month opens on the broadcast scene of its crisis; each answer shows the headline it is likely to cause; Execute cuts to the result scene and the paper builds itself around what you did, with why under each number. The reveal is the retrospective edition. References: Hades' pick moment, Frostpunk, [Democracy 4](https://www.positech.co.uk/democracy4/)'s cause lines, [NumberFlow](https://number-flow.barvian.me/), React's ViewTransition, the game's own scene guide. Risk: a headline shown as a prediction must be true to the engine, or it repeats the untrue moments customers already caught on the result card.

**The architect's and the UX designer's advice**: C for how a month begins and ends, since it builds on what is built and praised; A's document and stamp for the one real call, and A's carousel with a rack for the phone; B's map behaviour as the context panel on wide screens, not as the stage. One lead per screen in every case.

## Patterns to take first

1. **Consequence and intent before commit.** One card anatomy, the same slots in the same order on every answer: who it helps or hurts (the mission tag), what it costs, the biggest effect with a rough size, who reacts, who backs it. The other side's intent is a chip that says how sure your staff are. A card promises only what it can show the same way every time; an effect it cannot show is a reason to simplify the effect. Choose all and Skip say what they will and will not do; Skip is a named default, not a card among answers.
2. **Layers of why that cost no click.** The existing underline opens on hover and locks so the pointer can move into it; a tap sheet on a phone; at most two layers and about 40 words each; on terms and on every number of the result card. The result card lists predicted beside happened, so a swing always has a row it came from.
3. **The phone as its own layout.** One thing per screen at full size, a rack with a count that shows where you are and what is left, Execute on a pull-out review surface. Scroll snap first.
4. **Continuity as the desk's flow.** What you chose travels to the plan, the next thing arrives by itself, the result grows from Execute. One lead per screen with a short wave after it, nothing over about 300 ms on the desk, reduced motion honoured, and a sound on about five moments of a month, chosen in Design (commit, success and refusal first).
5. **Low-stakes items as quick cards.** Meetings and routine orders are one line with two answers in one stack; the meters that would move light up in the state band. The full screen is kept for the one real call.

Then: the map that points (fly to the subject, pulse it, dim the rest, a drawn front, intent arrows dashed while planned), a timeline strip of what is coming and when, quiet months that show the world and never an empty panel, rolling digits and a small trend on the state band, the newspaper's finish (balanced headlines, a drop cap that does not split a word).

A warning from Civilization VII: cutting clicks must never cut the why. Strategy players forgive density; they do not forgive a missing cause.

## Colour, type, icons, sound

- A faction colour is never the only carrier (shape, hatch or label too); at most five hues on the map at once; the red of war is not the red of hurts your mission.
- Text a player reads to decide stays in the present faces. A new face, at most one, marks a surface in the fiction (a document, a stamp) and needs the owner's approval.
- Interface controls keep their present icon set. Icons with more character for order families and crisis kinds are proposed to the owner, with credits.
- Sound stays synthesized, with no files. Silhouettes with no faces stay the rule for real leaders.
- Images made by an AI model that players see have a disclosure duty on stores and a weaker copyright position: ask before any is shipped.

## Measuring fun and clarity in a customers' round

- **The prediction test**: before a customer presses an answer, ask what will happen; compare with the result card. A wrong prediction is a fault of the card, not of the player.
- **Numbers the game can take itself**: time to the first decision in a game and in each month; clicks per month; the share of a month's steps where customers split between answers (a step everyone answers the same way is not a decision); how often an explanation is opened, and after which words; time on the result card; big moments skipped.
- **What to show and ask**: two builds of one month on the same seed (today's and the redesign), never a mock. Then: what happened this month in one sentence; which choice was really yours; what would you miss if it were gone; the prediction test on one card; one short questionnaire, read as a trend across rounds and never from one round.
- Synthetic customers can rate clarity and difficulty. Fun and taste need the owner and real players.

## The reference pictures

Twelve screenshots of public pages (Papers, Please on phones, Suzerain, Democracy 4, MapLibre, deck.gl, NumberFlow, game-icons.net, Project Linework, Interface In Game) were taken for study on 2026-12-21. They are not in this repository, since copying outside content needs the owner's approval: open the pages linked above, or ask the group manager for the study folder of that research. Look at them; never copy or ship one.

## Change log

- 2026-12-21: first version, from the UX designer's UI resources research, filtered by the software architect.
