# The Atlas

World Conflict's design system for the month: the game played on a night chart of the region, with the decision on a sheet of paper lying on it. It is direction B of iteration 5, revised after the concept test into the agreed prototype (the customers on 1920x1080, a 390x844 phone and a 1024x768 tablet all chose it). The tokens and components here are the exact values of that prototype; the build turns them into the game's own stylesheet.

Two surfaces, always together: **the chart** (night blue, the world and what your answers move) and **the paper** (cream, what you decide and what happened). Amber is the one action colour across both.

## Content fundamentals

The words are as much of the system as the colours. Every rule below was asked for by a customer or a reviewer.

- **Plain words, a sentence a line.** The ask is one question ("Iran hit a tanker: do you end your pause on strikes?"). At most 25 words before the first answer, the authored title kept.
- **The default has one name: "If you leave it".** It sits on its own answer card as a dashed stamp, and under the order cards as "If you leave it: no order this month (Free)". The recommended answer says "Recommended by your Chief of Staff" (a role, never a name alone). One card may carry both.
- **Free, in words.** Every default is free and says "Free". Capital is shown as ink diamonds with the figure ("◆ 2").
- **Banned words:** "Staff pick", "handled", "Let your staff handle it", "Flashpoint" and "Analyst" in player text, "Skip". The four ministers' free answers read "your foreign ministry takes the call", "your Defence Minister runs it", "your foreign minister hosts".
- **Whole numbers, rounded to the nearest.** Approval 41.72 shows 42%. A change is the difference of the two figures shown. Only growth and the "So close" gap keep one decimal. A real minus sign (−), never a hyphen.
- **One figure per fact.** Before Execute a chip says "about +8" (the answer's own size). After Execute a chip says only what happened ("Iran's view −100 → −91"), and the result card shows the same month-end figure as the chart.
- **Names with their country.** "Britain's Prime Minister, Andy Burnham"; "Iran's Supreme Leader, Mojtaba Khamenei". Countries, never their capitals ("Reply through Oman", not "via Muscat"). The month's own name for the player is kept in the headline ("the President").
- **Terms explained where they appear**, once: IRGC, Mobilization, the front ("who holds the ground, from 0 to 100: above 50 you hold more"), Score, World tension, a country's view of you.
- **Who acted, in one word:** You, or Minister.
- **The result leads with your move**, in the past tense: "You hit the IRGC navy at Bandar Abbas." Then the status with its cost ("Done, at a cost: approval about −5 from this answer"). A goal that is not met yet says why ("Not yet: the war is still on. It counts at the end of the game"), never a bare OFF TRACK.
- **When capital runs short, say so with the fix:** "Short of capital: your ministers take the free answer on the UAE visit." An answer you cannot pay for says "Needs ◆ 1 more" with a button that frees it.
- No em or en dashes anywhere; use a colon, a comma or parentheses.

## Visual foundations

**The chart** fills the screen behind everything: `ocean` sea, `land` countries, `coast` lines, a quiet graticule. A country at war with you is hatched in `war`. Your answers draw on it: dashed is the default ("If you leave it"), solid `blue` is your pick, a numbered `blue-2` badge ties each mark to its step. Lines follow plausible routes (from the United States they enter from the chart's western edge, never across another country). Labels and chips are placed, then moved until none overlaps. Chips use the `chip` style on `glass` with a `line-2` border, `up` or `dn` with a signed figure.

**The paper** is `paper` with a faint noise texture (an SVG fractal noise at 9% ink, tiled 180px) and a lit top (`paper-2` to `paper`), `p-line` borders and `shadow-sheet`. Titles are Instrument Serif, the ask and reading text Newsreader, labels and buttons Geist, kickers, stamps and figures Geist Mono. The base size on paper is 17px.

**Stamps** are the paper's voice: YOUR PICK in `stamp` red, rotated −3°, 2px border; IF YOU LEAVE IT dashed in `leave`, not rotated; DONE on the result's print. Stamps sit in their own row under the card text, never over it.

**The picture slot is the chart** at every size. The game's scene for the card sits beside the title as a small print with a night grade. A missing scene is drawn as a marked sketch ("New scene to build"), never borrowed from another order.

### Layout by size

| Size | Arrangement |
| --- | --- |
| 1920x1080 | Band on top; the sheet docked left (content height), the order slip right, the chart between. Descriptions and sizes show on the card from 1800x1000. |
| 1024x768, 1440x900 | The same, tighter: short role in the band, short named steps that are never cut, Execute always visible at the slip's foot. |
| 720x450 | One pinned line; the chart is a 240px column on the left; the page scrolls and the step strip sits in the flow with Execute as its last step. |
| 390x844 | One pinned line, a 186px chart band, the sheet, and one pinned button (Next, then Execute). The decision fits with no scroll. |
| 3440x1440 | The chart gets the room; Background and the goals dock as a second column. |

**Background** opens over the chart, never over the answers: the free chart area between the sheet and the slip (up to 36rem) from 1024 to 1920 wide, its own column at 3440, over the chart column at 720x450, a bottom sheet on the phone. **How much?** opens beside the sheet the same way, inline on the phone, kept clear of the bottom bar.

## Motion

Every motion is at or under 300 ms, transform and opacity only, any press or key finishes it, and reduced motion turns it off (120 ms fades at most).

| Name | Duration | Use |
| --- | --- | --- |
| press | 80 ms | A button press. |
| quick | 140 ms | A chip or a tag appearing. |
| move | 280 ms | The camera flight to the region, a seal flying to the slip, a card arriving. |
| stamp | 220 ms | The YOUR PICK stamp landing. |
| sheet | 240 ms | A sheet or the Background dock opening. |

Easing: `cubic-bezier(0.16, 1, 0.3, 1)` for arrivals.

## Iconography

There is no icon set. The marks are the capital diamond (◆, an ink diamond in `brass` on paper and `amber` on the chart), the numbered step badge, the stamps, the compass and the chart's own pins and lines. Keys are shown as key caps only where a keyboard is in use (a fine pointer, or once a key is pressed), never on touch. Real leaders are silhouettes with no faces. No AI-generated images.

## Components

- **AnswerCard**: one answer on the paper sheet, with its cost seal, helps and hurts, Recommended by, the stamps and How much?; the blocked state with its fix.
- **PlanSlip**: the order slip: what will happen, step by step, the ledger, Choose all recommended and Execute.
- **GoalCard**: a mission goal with its state, its figure and the +1 ◆ badge while it still pays.
- **MapChip**: the chips on the chart before and after Execute, and the paper plate.
- **ResultCard**: the result led by your move, with one figure, the voice and the mission line.

Each component folder has its guidelines and a live preview. The full prototype (all states, all sizes) is the artifact "World Conflict, direction B: the Atlas".
