import { SignJWT } from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { requireUser, sessionSigningKey, signSessionJwt } from '@/lib/server/auth';

const req = (token: string) => new Request('https://app.test/api/threads', { headers: { authorization: `Bearer ${token}` } });

describe('requireUser', () => {
  beforeAll(() => {
    process.env.AUTH_JWT_SECRET = 'unit-test-secret-0123456789abcdef';
  });

  it('accepts a session token', async () => {
    const token = await signSessionJwt({ userId: 'u-1', email: 'a@test.local' });
    await expect(requireUser(req(token))).resolves.toEqual({ userId: 'u-1', email: 'a@test.local' });
  });

  it('rejects a same-key token that carries a purpose (pentest AUTH-08: Kite login state)', async () => {
    const forged = await new SignJWT({ purpose: 'kite-login', email: 'a@test.local' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('u-1')
      .setIssuedAt()
      .setExpirationTime('10m')
      .sign(sessionSigningKey());
    await expect(requireUser(req(forged))).rejects.toMatchObject({ status: 401 });
  });

  it('rejects a missing token', async () => {
    await expect(requireUser(new Request('https://app.test/api/threads'))).rejects.toMatchObject({ status: 401 });
  });
});
