/**
 * Tells the homepage (slash.markets, another origin, so it can't read this app's localStorage) that
 * someone is signed in: `slash_signed_in=1`, plus `slash_initial`, the one letter its avatar shows.
 *
 * These are display hints, never a credential: no token, email or id, and no server may trust them.
 * They are written wherever the session is (settings.ts) and expire together with the session token.
 */

const APP_HOST = 'app.slash.markets';
const SITE_DOMAIN = 'slash.markets';

/** The session token's expiry in epoch seconds, or 0 when it can't be read. */
function expiryOf(token: string): number {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(payload)) as { exp?: unknown };
    return typeof exp === 'number' ? exp : 0;
  } catch {
    return 0;
  }
}

/** The `document.cookie` lines for this session. No session, or an expired one, gives lines that delete both. */
export function signedInCookies(
  session: { token: string; email: string } | null,
  { hostname, protocol, now = Date.now() }: { hostname: string; protocol: string; now?: number },
): string[] {
  const left = session ? Math.max(0, Math.floor(expiryOf(session.token) - now / 1000)) : 0;
  const initial = /^[a-z0-9]/i.exec(session?.email ?? '')?.[0].toUpperCase() ?? '';
  // Only the real app may speak for the whole site: a preview or a test host keeps the cookie to itself.
  // On localhost, cookies ignore the port, so the local homepage sees them too.
  const attributes = [
    ...(hostname === APP_HOST ? [`Domain=${SITE_DOMAIN}`] : []),
    'Path=/',
    'SameSite=Lax',
    ...(protocol === 'https:' ? ['Secure'] : []),
  ].join('; ');
  const line = (name: string, value: string) => `${name}=${value}; Max-Age=${value ? left : 0}; ${attributes}`;
  return [line('slash_signed_in', left ? '1' : ''), line('slash_initial', left ? initial : '')];
}

export function writeSignedInCookies(session: { token: string; email: string } | null): void {
  for (const cookie of signedInCookies(session, window.location)) document.cookie = cookie;
}
