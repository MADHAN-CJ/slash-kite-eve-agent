/**
 * Where signed-out visitors go. The app has no public homepage of its own (that is slash.markets):
 * `/` sends everyone to sign-in, or to sign-up for `?auth=signup` (the link slash.markets uses).
 */
export const SIGN_IN = '/login';
export const SIGN_UP = '/register';

/** Only a page under /chat may be returned to after signing in; anything else is ignored. */
export function safeReturnTo(value: string | null | undefined): string | null {
  return value && /^\/chat(?:\?|$)/.test(value) ? value : null;
}

/** Sign-in, coming back to `returnTo` afterwards. */
export function signInUrl(returnTo?: string | null): string {
  const target = safeReturnTo(returnTo);
  return target ? `${SIGN_IN}?returnTo=${encodeURIComponent(target)}` : SIGN_IN;
}

/** `/?auth=signin|signup&…` → the matching page, with every other parameter kept (returnTo, q, utm_*). */
export function entryUrl(query: URLSearchParams): string {
  const rest = new URLSearchParams(query);
  const page = rest.get('auth') === 'signup' ? SIGN_UP : SIGN_IN;
  rest.delete('auth');
  const qs = rest.toString();
  return qs ? `${page}?${qs}` : page;
}
