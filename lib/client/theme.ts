'use client';

import { useSyncExternalStore } from 'react';
import { THEME_KEY as KEY } from '@/lib/v2/theme-boot';

/**
 * Light / dark for the chat app (markets-hero app.js `#theme`): the choice lives on
 * `<html data-theme>` and in localStorage under the prototype's own key, `theme`.
 * The root layout's boot script restores it on /chat before first paint; every
 * other page stays dark (the homepage and legal pages have no light palette).
 */

export type Theme = 'dark' | 'light';

const THEME_COLOR: Record<Theme, string> = { dark: '#0F1114', light: '#FAFAF8' };

export function savedTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

export function setTheme(theme: Theme): void {
  applyTheme(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // storage unavailable: the choice lasts for this page only
  }
}

function subscribe(onChange: () => void): () => void {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => mo.disconnect();
}

const current = (): Theme => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

/** The theme on screen, re-rendering when it changes (charts redraw in the new palette). */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, current, () => 'dark');
}
