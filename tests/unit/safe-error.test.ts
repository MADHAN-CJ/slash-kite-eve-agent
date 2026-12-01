import { DrizzleQueryError } from 'drizzle-orm/errors';
import { describe, expect, it } from 'vitest';
import { redact, safeErrorMessage, sanitizedError } from '@/agent/lib/safe-error';

const MSG = 'sell 50 RELIANCE if it breaks 2900, I hold 120 shares';
const EMAIL = 'trader.one@example.com';

function drizzleError() {
  const cause = new Error('duplicate key value violates unique constraint "messages_pkey"');
  return new DrizzleQueryError(
    'insert into "eve"."messages" ("id", "thread_id", "content") values ($1, $2, $3)',
    ['6f1c2b9e-1111-4222-8333-944455556666', 'thread-1', MSG],
    cause,
  );
}

describe('safeErrorMessage', () => {
  it('drops drizzle params (message text) but keeps the SQL shape and the driver reason', () => {
    const e = drizzleError();
    expect(e.message).toContain(MSG); // the leak this guards against
    const out = safeErrorMessage(e);
    expect(out).not.toContain('RELIANCE');
    expect(out).toContain('insert into "eve"."messages"');
    expect(out).toContain('duplicate key value violates unique constraint');
  });

  it('strips a params tail even when the error is not a DrizzleQueryError instance', () => {
    const e = new Error(`Failed query: select 1\nparams: ${EMAIL},123456`);
    expect(safeErrorMessage(e)).toBe('Failed query: select 1\nparams: [redacted]');
  });

  it('handles non-Error throws', () => {
    expect(safeErrorMessage(`boom for ${EMAIL}`)).toBe('boom for [email]');
    expect(safeErrorMessage(undefined)).toBe('undefined');
  });
});

describe('redact', () => {
  it.each([
    ['email', `no user ${EMAIL}`, 'no user [email]'],
    ['db url creds', 'connect postgresql://eve_app:s3cr3tP4ss@db.example.com:25061/x failed', 'connect postgresql://[redacted]@db.example.com:25061/x failed'],
    ['query-string token', 'GET /session/token?api_key=abc123&access_token=xyz789 failed', 'GET /session/token?api_key=[redacted]&access_token=[redacted] failed'],
    ['bearer', 'Authorization: Bearer abcdefgh12345678', 'Authorization: Bearer [redacted]'],
    ['kite auth header', 'headers {"Authorization":"token kiteapikey:accesstok3n"}', 'headers {"Authorization":"token [redacted]"}'],
    ['plain word "token" untouched', 'Kite token rejected by server', 'Kite token rejected by server'],
    ['jwt', 'bad token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl', 'bad token [jwt]'],
    ['long opaque', 'kite token AbCdEfGhIjKlMnOpQrStUvWxYz0123456789 rejected', 'kite token [secret] rejected'],
  ])('%s', (_name, input, expected) => {
    expect(redact(input)).toBe(expected);
  });

  it('leaves ordinary errors readable', () => {
    const s = "TypeError: Cannot read properties of undefined (reading 'map')";
    expect(redact(s)).toBe(s);
  });

  it('caps length', () => {
    expect(redact('x '.repeat(600)).length).toBeLessThanOrEqual(501);
  });
});

describe('sanitizedError', () => {
  it('keeps name and frames, scrubs the stack header, drops cause', () => {
    const e = drizzleError();
    const s = sanitizedError(e);
    expect(s.name).toBe(e.name);
    expect(s.stack).not.toContain('RELIANCE');
    expect(s.stack?.split('\n').slice(1).every((l) => /^\s+at /.test(l))).toBe(true);
    expect(s.stack?.split('\n').length).toBeGreaterThan(1);
    expect((s as { cause?: unknown }).cause).toBeUndefined();
  });
});
