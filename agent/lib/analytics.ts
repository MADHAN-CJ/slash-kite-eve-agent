import { PostHog } from 'posthog-node';
import type { AnalyticsEvent, AnalyticsEvents } from './analytics-events';

/**
 * Server-side PostHog capture (go-live 4.x). Used by Next route handlers (wrap in `after()` so the
 * response is not delayed) and by the agent's persist hook (awaited — hooks are observe-only).
 *
 * Off unless NEXT_PUBLIC_POSTHOG_KEY is set (the public project key; the same one the browser
 * uses). Never throws, never blocks longer than CAPTURE_TIMEOUT_MS: analytics must not be able to
 * break a login, a chat or a Zerodha connect.
 */
const CAPTURE_TIMEOUT_MS = 3000;
const DEFAULT_HOST = 'https://us.i.posthog.com';

const globalForPosthog = globalThis as unknown as { __slashPosthog?: PostHog | null };

function client(): PostHog | null {
  if (globalForPosthog.__slashPosthog !== undefined) return globalForPosthog.__slashPosthog;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  globalForPosthog.__slashPosthog = key
    ? new PostHog(key, {
        host: process.env.POSTHOG_HOST?.trim() || DEFAULT_HOST,
        // Serverless: send each event now rather than batching into a process that may freeze.
        flushAt: 1,
        flushInterval: 0,
        // Server IPs are Vercel's / the box's, not the user's — never geolocate them.
        disableGeoip: true,
      })
    : null;
  return globalForPosthog.__slashPosthog;
}

export async function trackServer<E extends AnalyticsEvent>(
  userId: string | null | undefined,
  event: E,
  properties: AnalyticsEvents[E],
): Promise<void> {
  const ph = client();
  if (!ph || !userId) return;
  try {
    await Promise.race([
      ph.captureImmediate({ distinctId: userId, event, properties: { ...properties, source: 'server' } }),
      new Promise((resolve) => setTimeout(resolve, CAPTURE_TIMEOUT_MS)),
    ]);
  } catch (e) {
    console.warn('[analytics] capture failed:', event, e instanceof Error ? e.message : e);
  }
}
