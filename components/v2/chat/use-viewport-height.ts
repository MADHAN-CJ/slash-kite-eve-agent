'use client';

import { useEffect } from 'react';

/** The CSS custom property `chat.css` reads for the shell's height (`var(--vvh, 100svh)`). */
const PROP = '--vvh';

/**
 * Sizes the chat shell to what the user can actually see.
 *
 * The shell is `height:100svh` with `overflow:hidden` on the body. On a phone the
 * on-screen keyboard changes the *visual* viewport without changing `svh`, and iOS
 * Safari also scrolls the (unscrollable) layout viewport to reveal the focused box.
 * When the keyboard goes while the box keeps focus (sending while streaming, swiping
 * the keyboard away) Safari does not always put the layout viewport back, so the
 * composer sits well above the toolbar with a blank band under it.
 *
 * `window.visualViewport` reports the visible height on every such change, so the
 * shell follows it and the document scroll is pinned to 0, where the body is meant
 * to stay. Pinch-zoom also shrinks the visual viewport (in CSS px), so updates at a
 * scale other than 1 are ignored and the last layout value stays. On desktop the
 * value equals `innerHeight`, so nothing moves.
 */
export function useViewportHeight() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const apply = () => {
      raf = 0;
      if (vv && vv.scale > 1.01) return;
      const h = Math.round(vv?.height ?? window.innerHeight);
      if (h > 0) root.style.setProperty(PROP, `${h}px`);
      // The body never scrolls; only the browser's keyboard dance moves it. Put it back.
      if (window.scrollY !== 0 || (vv && vv.offsetTop !== 0)) window.scrollTo(0, 0);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    // The keyboard's resize can arrive after the field blurs; look again shortly after.
    const onFocusOut = () => {
      schedule();
      clearTimeout(timer);
      timer = setTimeout(schedule, 350);
    };

    apply();
    vv?.addEventListener('resize', schedule);
    vv?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('pageshow', schedule);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      window.removeEventListener('pageshow', schedule);
      document.removeEventListener('focusout', onFocusOut);
      root.style.removeProperty(PROP);
    };
  }, []);
}
