import { PostHog } from 'posthog-node';
import type { AnalyticsEvent, AnalyticsEvents, PersonProperties } from './analytics-events';
import { safeErrorMessage, sanitizedError } from './safe-error';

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

/** True when server-side analytics is configured (callers skip work that only feeds PostHog). */
export function analyticsEnabled(): boolean {
  return client() !== null;
}

export async function trackServer<E extends AnalyticsEvent>(
  userId: string | null | undefined,
  event: E,
  properties: AnalyticsEvents[E],
  /** Person properties to set alongside the event (`$set`), e.g. the email at login. */
  person?: PersonProperties,
): Promise<void> {
  const ph = client();
  if (!ph || !userId) return;
  try {
    await Promise.race([
      ph.captureImmediate({
        distinctId: userId,
        event,
        properties: { ...properties, source: 'server', ...(person ? { $set: person } : {}) },
      }),
      new Promise((resolve) => setTimeout(resolve, CAPTURE_TIMEOUT_MS)),
    ]);
  } catch (e) {
    console.warn('[analytics] capture failed:', event, safeErrorMessage(e));
  }
}

/** Same error kind from the same place at most once a minute per instance (a down DB fails every hook). */
const ERROR_THROTTLE_MS = 60_000;
const lastErrorAt = new Map<string, number>();

/**
 * Server-side error tracking (go-live 6.2): send a SCRUBBED copy of the error to PostHog Error
 * Tracking. `where` names the code path (e.g. `api`, `persist.turn.completed`); extra context must
 * be ids, paths and codes only. Off without NEXT_PUBLIC_POSTHOG_KEY; never throws; ≤3 s.
 */
export async function captureServerError(
  error: unknown,
  context: { where: string; userId?: string | null } & Record<string, string | number | null | undefined>,
): Promise<void> {
  const ph = client();
  if (!ph) return;
  const { where, userId, ...extra } = context;
  const safe = sanitizedError(error);
  const key = `${where}|${safe.name}|${safe.message.slice(0, 80)}`;
  const now = Date.now();
  if (now - (lastErrorAt.get(key) ?? 0) < ERROR_THROTTLE_MS) return;
  lastErrorAt.set(key, now);
  if (lastErrorAt.size > 500) lastErrorAt.clear();
  try {
    await Promise.race([
      ph.captureExceptionImmediate(safe, userId ?? undefined, { ...extra, where, source: 'server' }),
      new Promise((resolve) => setTimeout(resolve, CAPTURE_TIMEOUT_MS)),
    ]);
  } catch (e) {
    console.warn('[analytics] error capture failed:', where, safeErrorMessage(e));
  }
}
