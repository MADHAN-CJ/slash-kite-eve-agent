'use client';

import { type RefObject, useEffect } from 'react';

/** Closes an open menu on a click outside it, or on Escape (which hands focus back to its button). */
export function useDismiss(open: boolean, menu: RefObject<HTMLElement | null>, close: () => void, opener?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      // The opener toggles by itself; closing here as well would reopen it on the click.
      if (!menu.current?.contains(t) && !opener?.current?.contains(t)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation(); // Escape closes the menu only, it does not also stop a running answer
      close();
      opener?.current?.focus();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', key, true);
    };
  }, [open, menu, close, opener]);
}
