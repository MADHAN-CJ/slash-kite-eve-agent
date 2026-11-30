import posthog from 'posthog-js';
import { getUser } from '@/lib/client/settings';

/**
 * PostHog in the browser (go-live 4.1). Runs once, before the app hydrates.
 *
 * Explicit events only (user decision 2026-11-30): this app shows holdings, positions and
 * account answers, so nothing is captured automatically — no autocapture (it records element
 * text), no session replay, no heatmaps or dead-click tracking, no surveys. Pageviews are sent
 * on navigation with the query string and hash stripped. Requests go through our own /ingest
 * path (next.config rewrites) so ad-blockers don't silently drop them.
 */
const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

function stripUrl(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    const u = new URL(value);
    return `${u.origin}${u.pathname}`;
  } catch {
    return value;
  }
}

if (key) {
  posthog.init(key, {
    api_host: '/ingest',
    ui_host: 'https://us.posthog.com',
    defaults: '2025-05-24',
    person_profiles: 'identified_only',
    // No cookies: the privacy page promises the app sets no tracking cookies.
    persistence: 'localStorage',
    autocapture: false,
    capture_pageview: 'history_change',
    capture_pageleave: true,
    disable_session_recording: true,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    disable_surveys: true,
    capture_exceptions: false,
    before_send: (event) => {
      if (!event) return event;
      for (const prop of ['$current_url', '$referrer', '$initial_referrer']) {
        if (prop in event.properties) event.properties[prop] = stripUrl(event.properties[prop]);
      }
      return event;
    },
  });
  const user = getUser();
  if (user) posthog.identify(user.id);
}
