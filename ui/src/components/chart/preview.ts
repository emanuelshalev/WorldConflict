/**
 * The answer under the pointer or the focus (B2): the scene's cards set it, the chart draws that
 * answer's marks as a preview ("pre") until the pointer leaves. Also whether All the figures is open.
 * A tiny external store, so a hover never re-renders the store's readers.
 */
import { useSyncExternalStore } from 'react';

export interface Preview {
  /** The agenda item's key ("crisis:<id>", "move", "meeting:<id>"). */
  key: string;
  /** The option id, or the move card's id. */
  id: string;
}

let preview: Preview | null = null;
let figures = false;
const subs = new Set<() => void>();
const emit = () => {
  for (const f of subs) f();
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export function setPreview(p: Preview | null): void {
  if (p?.key === preview?.key && p?.id === preview?.id) return;
  preview = p;
  emit();
}
export const usePreview = () => useSyncExternalStore(subscribe, () => preview, () => null);

export function setFiguresOpen(open: boolean): void {
  if (figures === open) return;
  figures = open;
  emit();
}
export const useFiguresOpen = () => useSyncExternalStore(subscribe, () => figures, () => false);
