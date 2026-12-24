import { useEffect, useRef, type RefObject } from 'react';

// Links by their element (an SVG icon's <use href> is not a Tab stop)
const FOCUSABLE =
  'button:not([disabled]), a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Makes everything on the page inert except the kept elements (and the elements that hold them), so
 * nothing outside a layer can take the focus, a Tab stop or a click; returns the undo, which clears
 * only what it set (a layer opened over another gives the one under it back when it closes).
 */
export function inertOutside(keep: readonly (Element | null | undefined)[]): () => void {
  const kept = keep.filter((k): k is Element => !!k && k.isConnected);
  const changed: HTMLElement[] = [];
  const walk = (parent: Element) => {
    for (const child of Array.from(parent.children)) {
      if (kept.includes(child)) continue;
      if (kept.some((k) => child.contains(k))) walk(child);
      else if (child instanceof HTMLElement && !child.inert && !/^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(child.tagName)) {
        child.inert = true;
        changed.push(child);
      }
    }
  };
  if (kept.length) walk(document.body);
  return () => {
    for (const el of changed) el.inert = false;
  };
}

/**
 * Every layer over the game, one way (the layout guideline; the reveal, the menu and a panel alike):
 * when it opens it takes the focus (its first control, else itself), keeps Tab inside it and makes
 * the rest of the page inert, so nothing behind it can take the focus or act unseen; when it closes
 * the focus goes back to what had it before (else to its opener). A panel that drops from a control
 * names that control as its opener, which stays live to close it again, and passes onDismiss, which
 * a press outside it calls. A component that already holds the layer's ref passes it as ref; keep
 * names controls outside the layer that must stay live while it is open (read when it opens).
 */
export function useModalFocus<T extends HTMLElement>(
  open: boolean,
  opts: { opener?: RefObject<HTMLElement | null>; onDismiss?: () => void; ref?: RefObject<T | null>; keep?: () => readonly (Element | null)[] } = {},
) {
  const own = useRef<T>(null);
  const ref = opts.ref ?? own;
  const dismiss = useRef(opts.onDismiss);
  const keep = useRef(opts.keep);
  useEffect(() => {
    dismiss.current = opts.onDismiss;
    keep.current = opts.keep;
  });
  const opener = opts.opener;
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const root = ref.current;
    if (!root) return;
    const openerEl = opener?.current ?? null;
    const release = inertOutside([root, openerEl, ...(keep.current?.() ?? [])]);
    const items = () => Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
    if (!root.contains(document.activeElement)) {
      const first = items()[0];
      if (first) first.focus({ preventScroll: true });
      else {
        if (!root.hasAttribute('tabindex')) root.tabIndex = -1;
        root.focus({ preventScroll: true });
      }
    }
    // A layer opened over this one makes it inert: this one's Tab and press outside wait until it closes
    const covered = () => !!root.closest('[inert]');
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || covered()) return;
      const list = items();
      if (list.length === 0) {
        e.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      if (!root.contains(document.activeElement) || document.activeElement === root) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (!dismiss.current || !t || covered() || root.contains(t) || openerEl?.contains(t)) return;
      dismiss.current();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown, true);
      release();
      const back = previous && previous.isConnected && previous !== document.body ? previous : openerEl;
      back?.focus?.({ preventScroll: true });
    };
  }, [open, opener, ref]);
  return ref;
}
