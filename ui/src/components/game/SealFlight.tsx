import { DUR, flyBetween, prefersReducedMotion } from '../../lib/motion';
import { sound } from '../../lib/sound';
import { ensureSealSprite } from './sealSprite';

/**
 * Seal flights (design-feel.md section 4, "Spend" and "Refund"): a copy of a wax seal travels on
 * a quadratic arc peaking 60 px above the straight line, scale 1 to 1.25 to 0.62, rotating 20
 * degrees, and plays `spend` (or `refund`) as it lands. The whole of it keeps the motion budget
 * (every motion at or under 300 ms, the integrated review): it leaves at the press, flies `DUR.move`
 * (280 ms), and several seals leave a few ms apart so the last lands by 300 ms (`sealSchedule`).
 * Reduced motion: no flight, the sound still plays.
 *
 * The bank's own state (full seal to imprint) is the caller's React state: change it at the
 * press, then call these for the motion. Targets are plain elements, e.g.
 * `document.querySelector('[data-card-id="o3"] [data-seal-target]')`.
 */

/** The longest a seal flight may take, from the press to the last landing (every motion at or under 300 ms). */
export const SEAL_BUDGET = 300;

/**
 * When each of `count` seals leaves (ms after the press) and how long it flies: all at once with
 * `DUR.move`, the stagger shrunk so the last one lands within `SEAL_BUDGET`.
 */
export function sealSchedule(count: number, stagger = 80): Array<{ delay: number; duration: number }> {
  const n = Math.max(1, Math.floor(count));
  const duration = Math.min(DUR.move, SEAL_BUDGET);
  const gap = n > 1 ? Math.max(0, Math.min(stagger, Math.floor((SEAL_BUDGET - duration) / (n - 1)))) : 0;
  return Array.from({ length: n }, (_, i) => ({ delay: i * gap, duration }));
}

function sealNode(size: number): SVGSVGElement {
  ensureSealSprite();
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('class', 'wc-seal wc-seal-flying');
  svg.innerHTML = '<use href="#wc-seal-full"></use>';
  return svg;
}

/**
 * Pick the element a seal leaves from: the first imprint (the seal that just turned, when the
 * caller already updated its state), else the rightmost full seal, else the bank itself.
 */
function lastSeal(bank: Element): Element {
  const imprint = bank.querySelector('[data-seal="imprint"]');
  if (imprint) return imprint;
  const all = bank.querySelectorAll('[data-seal="full"],[data-seal="new"]');
  return all[all.length - 1] ?? bank;
}

export interface SealFlightOptions {
  /** How many seals fly (one after another, `stagger` ms apart). */
  count?: number;
  stagger?: number;
  /** Size of the flying seal in px (default: the source seal's size, or 30). */
  size?: number;
  /** Fly from (or to) this exact element instead of looking up a seal in the bank. */
  exact?: boolean;
  /** Called after each landing with the seal's index. */
  onLand?: (i: number) => void;
}

/** Queue an order: seals fly from the bank to the order's cost slot, `spend` on each landing. */
export async function spendSeals(bank: Element | null | undefined, target: Element | null | undefined, opts: SealFlightOptions = {}): Promise<void> {
  const { count = 1, stagger = 80, onLand } = opts;
  // Reduced motion: no flight at all, each landing at once with its sound
  if (!bank || !target || prefersReducedMotion()) {
    for (let i = 0; i < count; i++) {
      sound.play('spend');
      if (bank && target) onLand?.(i);
    }
    return;
  }
  const from = opts.exact ? bank : lastSeal(bank);
  const size = opts.size ?? Math.round(from.getBoundingClientRect().width || 30);
  const flights: Promise<void>[] = [];
  sealSchedule(count, stagger).forEach(({ delay, duration }, i) => {
    flights.push(
      new Promise<void>((resolve) => {
        window.setTimeout(() => {
          void flyBetween(from, target, {
            node: sealNode(size),
            duration,
            onLand: () => {
              sound.play('spend');
              onLand?.(i);
            },
          }).then(resolve);
        }, delay);
      }),
    );
  });
  await Promise.all(flights);
}

/** Undo or remove: the reverse path, `refund` on landing. */
export async function refundSeals(source: Element | null | undefined, bank: Element | null | undefined, opts: SealFlightOptions = {}): Promise<void> {
  const { count = 1, stagger = 80, onLand } = opts;
  if (!source || !bank || prefersReducedMotion()) {
    sound.play('refund');
    if (source && bank) for (let i = 0; i < count; i++) onLand?.(i);
    return;
  }
  const to = opts.exact ? bank : (bank.querySelector('[data-seal="imprint"]') ?? bank);
  const size = opts.size ?? Math.round(to.getBoundingClientRect().width || 30);
  const flights: Promise<void>[] = [];
  sealSchedule(count, stagger).forEach(({ delay, duration }, i) => {
    flights.push(
      new Promise<void>((resolve) => {
        window.setTimeout(() => {
          void flyBetween(source, to, {
            node: sealNode(size),
            duration,
            rotate: -20,
            scale: [0.62, 1.25, 1],
            onLand: () => {
              if (i === 0) sound.play('refund');
              onLand?.(i);
            },
          }).then(resolve);
        }, delay);
      }),
    );
  });
  await Promise.all(flights);
}
