import { afterEach, describe, expect, it, vi } from 'vitest';
import { retainWithClient, retentionEnabled, type RetentionClient } from '@/lib/server/retention';
import { GET } from '@/app/api/ops/retention/route';

const originalFlag = process.env.RETENTION_CLEANUP_ENABLED;
const originalSecret = process.env.CRON_SECRET;
afterEach(() => {
  if (originalFlag === undefined) delete process.env.RETENTION_CLEANUP_ENABLED;
  else process.env.RETENTION_CLEANUP_ENABLED = originalFlag;
  if (originalSecret === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = originalSecret;
});
const now = new Date('2026-12-22T08:00:00Z');
const makeClient = () => ({ query: vi.fn<RetentionClient['query']>(async () => ({ rows: [{ messages: 2, chat_headers: 1, email_contents: 3 }], rowCount: 1 })) });

describe('retention safeguards', () => {
  it('previews counts with the 30-day cutoff without deleting or updating', async () => {
    const client = makeClient();
    const result = await retainWithClient(client, false, now);
    expect(result).toMatchObject({ applied: false, cutoff: '2026-11-22T08:00:00.000Z', messages: 2 });
    expect(client.query.mock.calls.some(([sql]) => /^(DELETE|UPDATE)/.test(sql))).toBe(false);
  });
  it('scrubs content transactionally while keeping deleted-session markers and mail deduplication state', async () => {
    const client = makeClient();
    await retainWithClient(client, true, now);
    const statements = client.query.mock.calls.map(([sql]) => sql);
    expect(statements.some(sql => /DELETE FROM eve\.threads/.test(sql))).toBe(false);
    expect(statements.some(sql => /DELETE FROM eve\.messages/.test(sql))).toBe(true);
    const mail = statements.find(sql => sql.startsWith('UPDATE eve.notification_jobs'))!;
    expect(mail).toContain("'episode',payload->'episode'");
    expect(mail).toContain("'day',payload->'day'");
    expect(mail).toContain('greatest(expires_at, coalesce(sent_at, created_at)) <= $1');
    expect(mail).not.toMatch(/SET state|SET sent_at|SET provider_id/);
    expect(statements.at(-1)).toBe('COMMIT');
  });
  it('rolls back all content changes when one operation fails', async () => {
    const client = makeClient();
    client.query.mockImplementation(async (sql: string) => {
      if (sql.startsWith('UPDATE eve.notification_jobs')) throw new Error('database unavailable');
      return { rows: [], rowCount: 0 };
    });
    await expect(retainWithClient(client, true, now)).rejects.toThrow();
    expect(client.query.mock.calls.at(-1)?.[0]).toBe('ROLLBACK');
    expect(client.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(false);
  });
  it('rejects invalid dates before touching the database', async () => {
    const client = makeClient();
    await expect(retainWithClient(client, true, new Date('invalid'))).rejects.toThrow('Invalid');
    expect(client.query).not.toHaveBeenCalled();
  });
  it('requires exact activation and authenticates cron requests even while disabled', async () => {
    delete process.env.RETENTION_CLEANUP_ENABLED;
    expect(retentionEnabled()).toBe(false);
    process.env.RETENTION_CLEANUP_ENABLED = '1';
    expect(retentionEnabled()).toBe(false);
    process.env.CRON_SECRET = 'a'.repeat(32);
    expect((await GET(new Request('https://app.example.com/api/ops/retention'))).status).toBe(401);
    const response = await GET(new Request('https://app.example.com/api/ops/retention', {
      headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
    }));
    expect(await response.json()).toEqual({ enabled: false, applied: false });
  });
});
