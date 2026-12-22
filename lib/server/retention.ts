import { Client } from 'pg';
import { pgConfig } from '@/agent/lib/db/client';

const DAY = 86_400_000;
export const CONTENT_RETENTION_DAYS = 30;
export const retentionEnabled = () => process.env.RETENTION_CLEANUP_ENABLED === 'true';

// Keep thread tombstones: the proxy must continue rejecting deleted sessions.
// This cleans the app's display database, not Eve's independent workflow store.
const deletedChat = `deleted_at <= $1 AND (busy_since IS NULL OR busy_since < $2)`;
const oldMail = `greatest(expires_at, coalesce(sent_at, created_at)) <= $1`;
const hasMailContent = `((payload - 'episode' - 'day') <> '{}'::jsonb OR subject IS NOT NULL OR html IS NOT NULL
  OR plain_text IS NOT NULL OR chart_png IS NOT NULL OR provider_payload IS NOT NULL OR last_error IS NOT NULL)`;

export interface RetentionClient {
  query(text: string, values?: Date[]): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
}

/** Preview is the default. A single transaction prevents partially scrubbed records. */
export async function retainWithClient(client: RetentionClient, apply = false, now = new Date()) {
  if (!Number.isFinite(now.getTime())) throw new Error('Invalid retention timestamp');
  const cutoff = new Date(now.getTime() - CONTENT_RETENTION_DAYS * DAY);
  const idle = new Date(now.getTime() - 10 * 60_000);
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '30s'");
    const { rows: [counts] } = await client.query(`SELECT
      (SELECT count(*)::int FROM eve.messages m JOIN eve.threads t ON t.id=m.thread_id
        WHERE ${deletedChat}) AS messages,
      (SELECT count(*)::int FROM eve.threads WHERE ${deletedChat}
        AND (title IS NOT NULL OR continuation_token IS NOT NULL OR client_key IS NOT NULL)) AS chat_headers,
      (SELECT count(*)::int FROM eve.notification_jobs WHERE ${oldMail} AND ${hasMailContent}) AS email_contents`, [cutoff, idle]);
    if (apply) {
      // Lock the candidate thread rows so active mirror writes cannot race the scrub.
      await client.query(`SELECT id FROM eve.threads WHERE ${deletedChat} FOR UPDATE`, [cutoff, idle]);
      await client.query(`DELETE FROM eve.messages WHERE thread_id IN
        (SELECT id FROM eve.threads WHERE ${deletedChat})`, [cutoff, idle]);
      await client.query(`UPDATE eve.threads SET title=NULL, continuation_token=NULL, client_key=NULL
        WHERE ${deletedChat}`, [cutoff, idle]);
      // Preserve delivery/deduplication counters and provider IDs, not email bodies or payloads.
      // Future/long-lived jobs are protected by expires_at, even when created long ago.
      await client.query(`UPDATE eve.notification_jobs SET
        payload=jsonb_strip_nulls(jsonb_build_object('episode',payload->'episode','day',payload->'day')), subject=NULL,
        html=NULL, plain_text=NULL, chart_png=NULL, provider_payload=NULL, last_error=NULL
        WHERE ${oldMail} AND ${hasMailContent}`, [cutoff]);
    }
    await client.query('COMMIT');
    return { applied: apply, cutoff: cutoff.toISOString(), ...counts };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

export async function runRetention(apply = false) {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  const client = new Client({ ...pgConfig(url), connectionTimeoutMillis: 5_000 });
  await client.connect();
  try { return await retainWithClient(client, apply); }
  finally { await client.end(); }
}
