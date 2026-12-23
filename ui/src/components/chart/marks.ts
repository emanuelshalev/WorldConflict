/**
 * The marks and forecast chips of one answer (B2, design review 8.2 and 8.3 B2-a): each comes only
 * from the answer's own data. One mark per action (a line from where the player's forces stand to
 * the target's place or capital) and one per relations key (a ring on that country, its chip hung
 * from it); nothing else draws. A country off the chart is reached at the chart's edge, at its
 * bearing, never through the Home inset. Chips before Execute are forecasts, said with "about".
 */
import { fmtForecast } from '../../lib/numbers';
import placesData from './places.json';
import type { Anchor, ChartChip, ChartMark, ChipTone, LonLat, MarkShape, MarkStyle, MarkTone } from './types';

export interface Place {
  name: string;
  lon: number;
  lat: number;
  country?: string;
  role?: 'staging' | 'target' | 'event' | 'sea';
  small?: boolean;
}
export interface FlashpointPlaces {
  frame: [number, number, number, number];
  places: Place[];
}

const PLACES = placesData as unknown as Record<string, FlashpointPlaces | string>;

/** A flashpoint's frame and places, or none (Term and Legacy months frame the countries). */
export function placesOf(flashpoint: string | undefined): FlashpointPlaces | null {
  const p = flashpoint ? PLACES[flashpoint] : undefined;
  return p && typeof p === 'object' ? p : null;
}

/** Place names to degrees, for the chart's anchors. */
export function placeIndex(fp: FlashpointPlaces | null): Record<string, LonLat> {
  const out: Record<string, LonLat> = {};
  for (const p of fp?.places ?? []) out[p.name] = [p.lon, p.lat];
  return out;
}

/** An answer as the chart reads it: a crisis or meeting option, or a mission move card's order. */
export interface AnswerLike {
  id: string;
  label: string;
  effects?: Record<string, number>;
  actions?: Array<{ type: string; targetCountryId?: string }>;
  tensionDelta?: number;
}

export interface MarkContext {
  home: string;
  flashpoint?: string;
  /** "Iran", "the UAE": a country's short name for chips and labels. */
  name: (id: string) => string;
  /** Where World tension's chip hangs (the event's place, else the first country of the subject). */
  tensionAt?: Anchor;
  /** The forecast's words for a change: "about +8", "a little up" (B4's formatter). */
  forecast?: (v: number, key: string) => string;
}

const HOSTILE = /^(MILITARY_AIRSTRIKE|MILITARY_DEPLOY_BORDER|NUCLEAR_STRIKE|DIPLOMACY_DECLARE_WAR|DIPLOMACY_DENOUNCE|DIPLOMACY_BREAK_ALLIANCE|DIPLOMACY_SANCTION|ECONOMY_SANCTION|ECONOMY_EMBARGO|INTEL_SABOTAGE|INTEL_DESTABILIZE|INTEL_ASSASSINATE|INTEL_COUP|INTEL_SUPPORT_REBELS|INTEL_MISINFORMATION)/;
const FRIENDLY = /^(DIPLOMACY_IMPROVE_RELATIONS|DIPLOMACY_PROPOSE_ALLIANCE|DIPLOMACY_PROPOSE_CEASEFIRE|DIPLOMACY_MEDIATE|ECONOMY_AID|ECONOMY_TRADE|HUMANITARIAN)/;
const STRIKE = /AIRSTRIKE|NUCLEAR_STRIKE|STRIKE/;
const QUIET = /^INTEL_|CEASEFIRE|MEDIATE/;
const MILITARY = /^(MILITARY_|NUCLEAR_STRIKE|INTEL_SABOTAGE)/;

const VERB: Array<[RegExp, string]> = [
  [/AIRSTRIKE|NUCLEAR_STRIKE/, 'Strike'],
  [/DEPLOY_BORDER/, 'Troops to'],
  [/IMPROVE_RELATIONS/, 'Court'],
  [/PROPOSE_ALLIANCE/, 'Pact with'],
  [/CEASEFIRE/, 'Ceasefire with'],
  [/MEDIATE/, 'Mediate with'],
  [/DENOUNCE/, 'Denounce'],
  [/DECLARE_WAR/, 'War on'],
  [/SANCTION|EMBARGO/, 'Sanctions on'],
  [/^INTEL_/, 'Covert:'],
];

export const toneOf = (type: string): MarkTone => (HOSTILE.test(type) ? 'red' : FRIENDLY.test(type) ? 'green' : 'blue');
export const shapeOf = (type: string): MarkShape => (STRIKE.test(type) ? 'arc' : QUIET.test(type) ? 'dot' : 'line');

/** The forecast's words before Execute, through the one formatter (B4): "about +8", "a little up"; growth keeps one decimal. */
export function aboutText(v: number, key = ''): string {
  const t = fmtForecast(v, key === 'growth' ? '%/yr' : undefined);
  // Math.round(-0.5) is -0, so a change of exactly -0.5 would read "about 0" (reported to B4)
  return /^about [+−]?0(\.0)?$/.test(t) ? (v > 0 ? 'a little up' : 'a little down') : t;
}

const HOME_LABEL: Record<string, string> = {
  approval: 'Approval',
  stability: 'Stability at home',
  legitimacy: 'Legitimacy',
  mobilization: 'Mobilization',
  growth: 'Growth',
  militaryStrength: 'Military strength',
  economy: 'The economy',
};
/** Keys where a rise is not simply good or bad for the player. */
const NEUTRAL = new Set(['mobilization']);

function placeFor(fp: FlashpointPlaces | null, country: string, role: Place['role']): Place | undefined {
  return fp?.places.find((p) => p.country === country && p.role === role);
}

/** The marks of one answer: exactly one per action and one per relations key (B2-a's unit test). */
export function marksFor(a: AnswerLike, step: number, style: MarkStyle, ctx: MarkContext): ChartMark[] {
  const fp = placesOf(ctx.flashpoint);
  const out: ChartMark[] = [];
  (a.actions ?? []).forEach((act, i) => {
    const target = act.targetCountryId && act.targetCountryId !== ctx.home ? act.targetCountryId : null;
    const staging = placeFor(fp, ctx.home, 'staging');
    const from: Anchor = staging && target ? { place: staging.name } : { home: true };
    const land = target && MILITARY.test(act.type) ? placeFor(fp, target, 'target') : undefined;
    const to: Anchor = target ? (land ? { place: land.name } : { country: target }) : { home: true };
    const verb = VERB.find(([re]) => re.test(act.type))?.[1];
    const where = land ? land.name : target ? ctx.name(target) : '';
    out.push({
      id: `${step}:${a.id}:a${i}`,
      step,
      source: { kind: 'action', type: act.type, ...(target ? { target } : {}) },
      from,
      to,
      tone: toneOf(act.type),
      shape: target ? shapeOf(act.type) : 'pin',
      style,
      label: verb && where ? `${verb}${verb.endsWith(':') ? ' ' : verb === 'Strike' ? ': ' : ' '}${where}` : undefined,
    });
  });
  for (const k of Object.keys(a.effects ?? {})) {
    if (!k.startsWith('relations:')) continue;
    const c = k.slice(10);
    if (!c || c === ctx.home || !a.effects?.[k]) continue;
    out.push({ id: `${step}:${a.id}:${k}`, step, source: { kind: 'relations', country: c }, from: { country: c }, to: { country: c }, tone: (a.effects[k] ?? 0) > 0 ? 'green' : 'red', shape: 'pin', style });
  }
  return out;
}

const possessive = (n: string) => (/s$/.test(n) ? `${n}'` : `${n}'s`);

/** The forecast chips of one answer: each relations key on its country, home figures at home, tension at its place. */
export function chipsFor(a: AnswerLike, step: number, style: MarkStyle, ctx: MarkContext, rank = step): ChartChip[] {
  const words = ctx.forecast ?? aboutText;
  const out: ChartChip[] = [];
  const tone = (v: number, k: string): ChipTone => (NEUTRAL.has(k) ? 'flat' : v > 0 ? 'up' : 'dn');
  for (const [k, v] of Object.entries(a.effects ?? {})) {
    if (!v || k === 'pc') continue;
    if (k.startsWith('relations:')) {
      const c = k.slice(10);
      if (c === ctx.home) continue;
      out.push({ id: `${step}:${a.id}:${k}`, step, at: { country: c }, text: `${possessive(ctx.name(c))} view ${words(v, k)}`, tone: tone(v, k), style, rank });
    } else if (k === 'relationsAllies') {
      out.push({ id: `${step}:${a.id}:${k}`, step, at: { home: true }, text: `Allies' view ${words(v, k)}`, tone: tone(v, k), style, rank });
    } else if (HOME_LABEL[k]) {
      out.push({ id: `${step}:${a.id}:${k}`, step, at: { home: true }, text: `${HOME_LABEL[k]} ${words(v, k)}`, tone: tone(v, k), style, rank });
    }
  }
  if (a.tensionDelta) {
    out.push({ id: `${step}:${a.id}:tension`, step, at: ctx.tensionAt ?? { home: true }, text: `World tension ${words(a.tensionDelta, 'tension')}`, tone: a.tensionDelta < 0 ? 'up' : 'dn', style, rank });
  }
  return out;
}

/** Where World tension's chip hangs for a subject: the event's place, else its first country. */
export function tensionAnchor(flashpoint: string | undefined, countries: string[], home: string): Anchor {
  const ev = placesOf(flashpoint)?.places.find((p) => p.role === 'event');
  if (ev) return { place: ev.name };
  const c = countries.find((id) => id !== home);
  return c ? { country: c } : { home: true };
}
