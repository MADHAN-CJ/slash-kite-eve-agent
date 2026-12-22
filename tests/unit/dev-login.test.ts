import { describe, expect, it, vi } from 'vitest';

vi.mock('@/agent/lib/db/client', () => ({ db: () => ({}) }));

import { devLogin, REVIEWER_LOGIN_EMAIL } from '@/lib/server/otp';

const env = (over: Record<string, string | undefined>) => ({ NODE_ENV: 'development', ...over }) as NodeJS.ProcessEnv;

describe('fixed-code login', () => {
  it('is off unless both the address and the code are configured', () => {
    expect(devLogin(env({}))).toBeNull();
    expect(devLogin(env({ DEV_LOGIN_EMAIL: 'a@b.c' }))).toBeNull();
    expect(devLogin(env({ DEV_LOGIN_CODE: '123456' }))).toBeNull();
  });

  it('accepts any configured address outside production', () => {
    expect(devLogin(env({ DEV_LOGIN_EMAIL: ' Dev@Example.com ', DEV_LOGIN_CODE: ' 654321 ' }))).toEqual({
      email: 'dev@example.com',
      code: '654321',
    });
  });

  it('accepts only the reviewer address in production', () => {
    const production = { NODE_ENV: 'production', DEV_LOGIN_CODE: '123456' };
    expect(devLogin(env({ ...production, DEV_LOGIN_EMAIL: REVIEWER_LOGIN_EMAIL }))).toEqual({
      email: 'mcp-review@theaicompany.org',
      code: '123456',
    });
    expect(devLogin(env({ ...production, DEV_LOGIN_EMAIL: 'mcp-review@theaicompany.org.evil.example' }))).toBeNull();
    expect(devLogin(env({ ...production, DEV_LOGIN_EMAIL: 'test@slash.markets' }))).toBeNull();
    expect(devLogin(env({ NODE_ENV: 'production', DEV_LOGIN_EMAIL: REVIEWER_LOGIN_EMAIL }))).toBeNull();
  });
});
