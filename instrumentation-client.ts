import posthog from 'posthog-js';
import { redact } from '@/agent/lib/safe-error';
import { getUser } from '@/lib/client/settings';

/**
 * PostHog in the browser (go-live 4.1). Runs once, before the app hydrates.
 *
 * Explicit events only (user decision 2026-11-30): this app shows holdings, positions and
 * account answers, so nothing is captured automatically — no autocapture (it records element
 * text), no session replay, no heatmaps or dead-click tracking, no surveys. The one exception is
 * error tracking (go-live 6.x, user decision 2026-11-30): uncaught errors, scrubbed. Pageviews are sent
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

type ExceptionFrame = { filename?: unknown; abs_path?: unknown };
type ExceptionEntry = { value?: unknown; stacktrace?: { frames?: ExceptionFrame[] } };

/** $exception: scrub message text (emails, tokens, query params) and frame URLs (query/hash). */
function scrubException(props: Record<string, unknown>): void {
  if (typeof props.$exception_message === 'string') props.$exception_message = redact(props.$exception_message);
  const list = props.$exception_list;
  if (!Array.isArray(list)) return;
  for (const entry of list as ExceptionEntry[]) {
    if (typeof entry.value === 'string') entry.value = redact(entry.value);
    for (const frame of entry.stacktrace?.frames ?? []) {
      frame.filename = stripUrl(frame.filename);
      frame.abs_path = stripUrl(frame.abs_path);
    }
  }
}

if (key) {
  posthog.init(key, {
    api_host: '/ingest',
    ui_host: 'https://us.posthog.com',
    defaults: '2025-05-24',
    person_profiles: 'identified_only',
    // One visitor across slash.markets and app.slash.markets (user decision 2026-12-28): the id lives
    // in a first-party cookie on .slash.markets as well as localStorage, the same as the landing page
    // (Seo.astro there), so a visit that arrived with UTM tags and the sign-up that follows are one
    // person once identify() runs. The cookie wins over a stale per-origin localStorage id. Preview
    // and local hosts keep their own cookie (posthog-js scopes it to the site's own domain).
    persistence: 'localStorage+cookie',
    cross_subdomain_cookie: true,
    cookieWinsOnConflict: true,
    autocapture: false,
    capture_pageview: 'history_change',
    capture_pageleave: true,
    disable_session_recording: true,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    disable_surveys: true,
    // Error tracking (go-live 6.2): uncaught errors + unhandled rejections only — never console
    // errors (they can carry API payloads). Messages and frame URLs are scrubbed in before_send.
    capture_exceptions: {
      capture_unhandled_errors: true,
      capture_unhandled_rejections: true,
      capture_console_errors: false,
    },
    before_send: (event) => {
      if (!event) return event;
      for (const prop of ['$current_url', '$referrer', '$initial_referrer']) {
        if (prop in event.properties) event.properties[prop] = stripUrl(event.properties[prop]);
      }
      if (event.event === '$exception') scrubException(event.properties);
      return event;
    },
  });
  const user = getUser();
  // Email as a person property only (never the distinct id): names the account in the user report.
  if (user) posthog.identify(user.id, user.email ? { email: user.email } : undefined);
}
