import { describe, expect, it } from 'vitest';
import { signedInCookies } from '@/lib/client/signed-in-cookie';

const now = Date.UTC(2026, 11, 23);
const tokenFor = (exp: number) => `h.${Buffer.from(JSON.stringify({ sub: 'u_1', email: 'person@example.com', exp })).toString('base64url')}.s`;
const week = tokenFor(now / 1000 + 7 * 86400);
const prod = { hostname: 'app.slash.markets', protocol: 'https:', now };

describe('signedInCookies', () => {
  it('sets both for the whole site from the real app, for as long as the token lasts', () => {
    expect(signedInCookies({ token: week, email: 'person@example.com' }, prod)).toEqual([
      'slash_signed_in=1; Max-Age=604800; Domain=slash.markets; Path=/; SameSite=Lax; Secure',
      'slash_initial=P; Max-Age=604800; Domain=slash.markets; Path=/; SameSite=Lax; Secure',
    ]);
  });
  it('never carries the token, email or id', () => {
    const all = signedInCookies({ token: week, email: 'person@example.com' }, prod).join('\n');
    for (const secret of [week, 'person', 'example.com', 'u_1']) expect(all).not.toContain(secret);
  });
  it.each([
    ['signed out', null],
    ['an expired token', { token: tokenFor(now / 1000 - 1), email: 'p@example.com' }],
    ['an unreadable token', { token: 'nope', email: 'p@example.com' }],
  ])('deletes both for %s', (_, session) => {
    for (const c of signedInCookies(session, prod)) expect(c).toMatch(/^\w+=; Max-Age=0; Domain=slash\.markets;/);
  });
  it.each(['localhost', 'preview.vercel.app', 'test.slash.markets', 'app.slash.markets.evil.com'])('stays on its own host at %s', (hostname) => {
    expect(signedInCookies({ token: week, email: 'p@example.com' }, { hostname, protocol: 'http:', now }).join()).not.toMatch(/Domain|Secure/);
  });
  it('keeps an odd first character out of the cookie', () => {
    expect(signedInCookies({ token: week, email: '"x@example.com' }, prod)[1]).toMatch(/^slash_initial=; Max-Age=0/);
  });
});
