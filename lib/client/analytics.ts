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

/** Sign-out: forget the user so the next person on this browser starts anonymous. */
export function resetAnalytics(): void {
  if (ready()) posthog.reset();
}
