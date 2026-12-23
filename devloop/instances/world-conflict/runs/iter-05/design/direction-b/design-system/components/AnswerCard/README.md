# AnswerCard

One answer on the paper sheet: its label, what it helps and hurts, who recommends it, its cost and the stamps. Three or four cards make a decision; the first gets focus when the card arrives.

**States** (all in the preview): the default (dashed IF YOU LEAVE IT stamp, cost "Free"); recommended ("Recommended by your Foreign Minister"); your pick (YOUR PICK stamp in `stamp`, the border turns `stamp`); blocked (the bank cannot pay: "Needs ◆ 1 more" in `hurt` and a `navy` fix button that frees capital).

**Rules**
- Label in `answer-label` (Geist 650, 1.1rem). A term in the label is explained once in a `gloss` line under it.
- Tags are grouped: Helps (in `help`), then Hurts (in `hurt`), each with its goal name, never colour alone (✓ and ✕ marks).
- The cost seal is the last column: "Free" in words, or ink diamonds with the figure in `brass`.
- Stamps sit in the card's foot row, never over the text. One card may show both stamps.
- "How much?" in the foot opens the sizes beside the sheet (inline on the phone); the card never changes height when it opens.
- A key cap (1 to 4) shows only where a keyboard is in use.
- Choosing a card again does nothing on a crisis (it stays chosen); on the mission move it returns to no order.

The consumer provides the answer's label, gloss, tags, recommender role, cost and state.
