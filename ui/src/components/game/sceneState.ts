/**
 * Small shared state of the decision scene (B2): whether Background is open, which stays open on
 * every later scene once the player opens it, until closed (layout.md R-6, remembered per save),
 * and where the band's capital is, for the seals that fly from it.
 */
import { useSyncExternalStore } from 'react';
import { useGameStore } from '../../store/gameStore';

const KEY = 'wc.background.';
const subs = new Set<() => void>();
const saveKey = () => {
  const s = useGameStore.getState();
  return KEY + (s.saveId ?? 'any');
};
const read = (): boolean => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(saveKey()) === '1';
  } catch {
    return false;
  }
};
let open: boolean | null = null;

export function setBackground(v: boolean): void {
  open = v;
  try {
    if (v) localStorage.setItem(saveKey(), '1');
    else localStorage.removeItem(saveKey());
  } catch {
    // private mode: kept for this visit only
  }
  for (const f of subs) f();
}

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

/** Background open or closed, and its toggle. */
export function useBackground(): [boolean, () => void] {
  const v = useSyncExternalStore(
    subscribe,
    () => (open ??= read()),
    () => false,
  );
  return [v, () => setBackground(!v)];
}

/** The band's capital (the seals' bank): the first shown `[data-point="capital"]`. */
export function capitalBank(): Element | null {
  if (typeof document === 'undefined') return null;
  const els = [...document.querySelectorAll('[data-point="capital"]')];
  return els.find((e) => e.querySelector('[data-seal]') && e.getBoundingClientRect().width > 0) ?? els.find((e) => e.getBoundingClientRect().width > 0) ?? null;
}
