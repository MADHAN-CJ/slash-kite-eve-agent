import 'dotenv/config';
import { Pool } from 'pg';
import { PostHog } from 'posthog-node';
import type { PersonProperties } from '#lib/analytics-events.js';
import { classifyChat } from '#lib/chat-topic.js';
import { pgConfig } from '#lib/db/client.js';

/**
 * One-time backfill for the PostHog user-activity report (user decision 2026-12-21). New activity
 * carries these on its own (see analytics.ts and mirror.ts); this fills in what happened before:
 *
 *   1. every account's email as a person property (and removes the retired `kite_connected` /
 *      `kite_last_connected_at` properties: they ignored the daily token expiry, so they misled);
 *   2. a `chat_topic` event per existing chat (category + one model-written line), stamped at the
 *      chat's last user message and marked `backfilled: true`.
 *
 * Reads the database (read-only session), sends chat messages to Anthropic to label them, and
 * writes ONLY the labels and the person properties to PostHog. Safe to re-run: person properties
 * overwrite, and the report takes the newest `chat_topic` per chat.
 *
 *   DATABASE_URL=… NEXT_PUBLIC_POSTHOG_KEY=phc_… ANTHROPIC_API_KEY=… \
 *     npx tsx scripts/posthog-backfill.ts [--dry-run] [--no-chats] [--since 2026-12-01] [--users-schema prod]
 *
 * --no-chats does step 1 only. --users-schema names the schema of `users` when the URL's search_path
 * does not already point at it.
 */
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const DRY = flag('--dry-run');
const SINCE = value('--since');
const NO_CHATS = flag('--no-chats');
const USERS_SCHEMA = value('--users-schema');
if (USERS_SCHEMA && !/^[a-z_][a-z0-9_]*$/.test(USERS_SCHEMA)) throw new Error('--users-schema must be a plain schema name');
const U = USERS_SCHEMA ? `"${USERS_SCHEMA}".` : '';

async function main() {
  const url = process.env.DATABASE_URL;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim();
  if (!url) throw new Error('DATABASE_URL is not set');
  if (!key && !DRY) throw new Error('NEXT_PUBLIC_POSTHOG_KEY is not set (the project key, phc_…)');
  if (!NO_CHATS && !process.env.ANTHROPIC_API_KEY?.trim()) throw new Error('ANTHROPIC_API_KEY is not set');

  const pool = new Pool({ ...pgConfig(url), max: 2 });
  const client = await pool.connect();
  await client.query('SET default_transaction_read_only = on');
  const ph = key
    ? new PostHog(key, { host: process.env.POSTHOG_HOST?.trim() || 'https://us.i.posthog.com', flushAt: 20, disableGeoip: true })
    : null;

  try {
    const users = (
      await client.query<{ id: string; email: string }>(`select id, email from ${U}users`)
    ).rows;
    for (const u of users) {
      const person: PersonProperties = { email: u.email };
      if (!DRY) {
        ph!.capture({
          distinctId: u.id,
          event: '$set',
          properties: { $set: person, $unset: ['kite_connected', 'kite_last_connected_at'] },
        });
      }
    }
    console.log(`${DRY ? 'would set' : 'set'} person properties for ${users.length} accounts`);
    if (NO_CHATS) return;

    const chats = (
      await client.query<{ id: string; user_id: string; last_at: Date; turn: number; contents: string[] }>(
        `select t.id, t.user_id, max(m.created_at) as last_at, max(m.turn_sequence) as turn,
                array_agg(m.content order by m.turn_sequence, m.created_at) as contents
           from eve.threads t join eve.messages m on m.thread_id = t.id and m.role = 'user'
          where t.user_id is not null and t.deleted_at is null
          group by t.id, t.user_id
         having max(m.created_at) >= coalesce($1::timestamptz, '-infinity')
          order by max(m.created_at)`,
        [SINCE ?? null],
      )
    ).rows;
    console.log(`${chats.length} chats to label`);

    let sent = 0;
    let skipped = 0;
    const counts: Record<string, number> = {};
    for (const c of chats) {
      const label = await classifyChat(c.contents);
      if (!label) {
        skipped++;
        continue;
      }
      counts[label.topic] = (counts[label.topic] ?? 0) + 1;
      if (!DRY) {
        ph!.capture({
          distinctId: c.user_id,
          event: 'chat_topic',
          timestamp: c.last_at,
          properties: { chat_id: c.id, ...label, turn_number: c.turn, backfilled: true, source: 'server' },
        });
      }
      sent++;
      if (sent % 25 === 0) console.log(`  ${sent}/${chats.length}`);
    }
    console.log(`${DRY ? 'would send' : 'sent'} ${sent} chat_topic events, ${skipped} skipped (no label)`, counts);
  } finally {
    client.release();
    await pool.end();
    await ph?.shutdown();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
