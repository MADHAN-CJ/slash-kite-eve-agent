import { describe, expect, it } from 'vitest';
import { entryUrl, safeReturnTo, signInUrl } from '@/lib/v2/auth/routes';

const entry = (qs: string) => entryUrl(new URLSearchParams(qs));

describe('where signed-out visitors go', () => {
  it('sends / to sign-in, and to sign-up only when asked', () => {
    expect(entry('')).toBe('/login');
    expect(entry('auth=signin')).toBe('/login');
    expect(entry('auth=signup')).toBe('/register');
    expect(entry('auth=nonsense')).toBe('/login');
  });

  it('keeps every other parameter', () => {
    expect(entry('auth=signup&q=Is+TCS+up%3F&utm_source=x')).toBe('/register?q=Is+TCS+up%3F&utm_source=x');
    expect(entry('returnTo=%2Fchat%3Ftrade%3D1')).toBe('/login?returnTo=%2Fchat%3Ftrade%3D1');
  });

  it('only returns to pages under /chat', () => {
    expect(safeReturnTo('/chat')).toBe('/chat');
    expect(safeReturnTo('/chat?trade=1&side=BUY')).toBe('/chat?trade=1&side=BUY');
    for (const bad of ['https://evil.example/chat', '//evil.example', '/chatter', '/chat/../login', 'javascript:alert(1)', '', null, undefined]) {
      expect(safeReturnTo(bad)).toBeNull();
    }
    expect(signInUrl('/chat?thread=1')).toBe('/login?returnTo=%2Fchat%3Fthread%3D1');
    expect(signInUrl('//evil.example')).toBe('/login');
    expect(signInUrl()).toBe('/login');
  });
});
