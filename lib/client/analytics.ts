import posthog from 'posthog-js';
import type { AnalyticsEvent, AnalyticsEvents } from '@/agent/lib/analytics-events';

/**
 * Browser-side PostHog helpers (go-live 4.x). posthog-js is initialised in
 * instrumentation-client.ts only when NEXT_PUBLIC_POSTHOG_KEY is set; every helper here is a
 * no-op otherwise, so callers never need to check.
 */
function ready(): boolean {
  return typeof window !== 'undefined' && posthog.__loaded === true;
}

export function track<E extends AnalyticsEvent>(event: E, properties: AnalyticsEvents[E]): void {
  if (ready()) posthog.capture(event, properties);
}

/** Link this browser to our internal user id (never the email). */
export function identifyUser(userId: string): void {
  if (ready() && posthog.get_distinct_id() !== userId) posthog.identify(userId);
}

/**
 * Error tracking (go-live 6.2): report an error caught by a React error boundary. The message is
 * scrubbed by before_send (instrumentation-client.ts). `digest` = Next's id for a server error.
 */
export function captureError(error: unknown, context: { boundary: string; digest?: string }): void {
  if (ready()) posthog.captureException(error, { ...context });
}

/** Sign-out: forget the user so the next person on this browser starts anonymous. */
export function resetAnalytics(): void {
  if (ready()) posthog.reset();
}
