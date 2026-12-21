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

/** Person properties already sent from this page load, so a re-identify does not repeat them. */
let emailSentFor: string | null = null;

/**
 * Link this browser to our internal user id. The email is never the distinct id; it is set as a
 * person property (user decision 2026-12-21) so the PostHog user report can name the account.
 */
export function identifyUser(userId: string, email?: string): void {
  if (!ready()) return;
  const person = email && emailSentFor !== userId ? { email } : undefined;
  if (posthog.get_distinct_id() !== userId || person) posthog.identify(userId, person);
  if (person) emailSentFor = userId;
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
