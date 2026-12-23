/**
 * The chart's contract (architecture 11.2, B2-1): what every surface hands the Chart. The decision
 * scene (B2) passes the month's subject with the marks and forecast chips of each card's answer;
 * the result (B4) passes the same subject in the result phase with what happened. The Chart draws
 * the frame (the land, the subject, the camera on the free area between the panels), then the
 * marks, then the chips through one placement pass (chips.ts); nothing else draws on it.
 */

/** Longitude, latitude in degrees. */
export type LonLat = readonly [number, number];

/**
 * Where a mark ends or a chip hangs. Never an inset: a country off the chart is reached at the
 * chart's edge, at its bearing from the frame's centre.
 */
export type Anchor =
  /** A named place of the flashpoint (places.json): a port, a strait, where forces stage. */
  | { place: string }
  /** A country: its capital (CountryState.capital), else its label point. */
  | { country: string }
  /** The player's own country: its home figures (approval, mobilization) go in the Home list. */
  | { home: true };

/** Before Execute the chart shows the plan; after it, what happened. */
export type ChartPhase = 'plan' | 'result';

/** The month's subject: what the camera frames and how the land is coloured. */
export interface ChartSubject {
  /** The player's country. */
  home: string;
  /** The countries the subject involves (a crisis's affected countries), outlined and framed. */
  countries: string[];
  /** Countries at war with the player: hatched. */
  war: string[];
  /** The flashpoint's id, for its places; none in Term and Legacy. */
  flashpoint?: string;
  /** The event pin: pulses three times on arrival, then stays. */
  pin?: { at: Anchor; label: string; kicker?: string };
  /** An explicit frame [west, south, east, north] in degrees; else the countries' and places' extent. */
  frame?: readonly [number, number, number, number];
}

/** pen: if you leave it (dashed); mine: your pick (solid); pre: the answer under the pointer; done: after Execute. */
export type MarkStyle = 'pen' | 'mine' | 'pre' | 'done';
export type MarkTone = 'blue' | 'red' | 'green';
/** arc: a strike; dot: talks and covert moves (dotted); line: any other move; pin: a ring on one place (a relations key, a move at home). */
export type MarkShape = 'arc' | 'dot' | 'line' | 'pin';

/** One line on the chart, from one action or one relations key of one answer (marks.ts). */
export interface ChartMark {
  id: string;
  /** The card's number in the month (1 to 3): the badge on the line, the strip and the slip. */
  step: number;
  source: { kind: 'action'; type: string; target?: string } | { kind: 'relations'; country: string };
  from: Anchor;
  to: Anchor;
  tone: MarkTone;
  shape: MarkShape;
  style: MarkStyle;
  /** Words at the line's end ("Strike: Bandar Abbas"). */
  label?: string;
}

export type ChipTone = 'up' | 'dn' | 'flat';

/**
 * One figure on the chart. Before Execute a forecast, said with "about" (the answer's own size);
 * after Execute only what happened ("−100 → −91"). Placed without overlap; what does not fit is
 * counted in a "+n" chip that opens All the figures.
 */
export interface ChartChip {
  id: string;
  /** The card's number, as on its marks; none for a result chip. */
  step?: number;
  at: Anchor;
  text: string;
  tone: ChipTone;
  style: MarkStyle;
  /** Lower goes first when room is short (the card on screen before the others). */
  rank?: number;
}

/** Space in px the panels cover on each side of the chart's box. */
export interface ChartInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface ChartProps {
  subject: ChartSubject;
  phase: ChartPhase;
  marks?: ChartMark[];
  chips?: ChartChip[];
  /**
   * What covers the chart. Left out, the Chart measures the panels over it: `[data-map-panel="left"]`,
   * `[data-map-panel="right"]`, the state band and the strip, as globeFit does for the globe.
   */
  insets?: ChartInsets;
  /** Fly the camera to the frame (280 ms, once per load, any key or press finishes it). */
  fly?: boolean;
  /** The paper plate on the result ("Where your answers landed"). */
  plate?: { kicker: string; title: string };
  /** The counted "+n" chip opens All the figures. */
  onFigures?: () => void;
  /** A short description of the chart for a screen reader. */
  label: string;
  className?: string;
}
