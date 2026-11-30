/**
 * Proves scripts/db-roles.sql: every write path the app and the MCP take still works under the
 * per-service roles, and each role is refused outside its lane. LOCAL rehearsal databases only.
 *
 *   APP_DB_URL=postgresql://eve_app:…@127.0.0.1:5440/defaultdb \
 *   MCP_DB_URL=postgresql://mcp_prod:…@127.0.0.1:5440/defaultdb \
 *   ADMIN_DB_URL=postgresql://doadmin:…@127.0.0.1:5440/defaultdb \
 *   KITE_MCP_URL=http://127.0.0.1:8030 \
 *   [APP_POOL_URL=postgresql://eve_app:…@127.0.0.1:6440/defaultdb]   # app traffic via PgBouncer
 *   npx tsx --env-file=.env scripts/db-roles-check.ts
 *
 * KITE_MCP_URL must be a running MCP connected to the same database as mcp_prod (it mints the
 * grant, which exercises the MCP's own writes). Resend and Kite calls are intercepted in-process.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';

const env = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is required`);
  return v;
};
const APP = env('APP_DB_URL');
const MCP = env('MCP_DB_URL');
const ADMIN = env('ADMIN_DB_URL');
const POOL = process.env.APP_POOL_URL; // optional PgBouncer (transaction mode) in front of eve_app
for (const url of [APP, MCP, ADMIN, env('KITE_MCP_URL'), ...(POOL ? [POOL] : [])]) {
  const host = new URL(url).hostname;
  if (!['127.0.0.1', 'localhost'].includes(host)) throw new Error(`refusing non-local target ${host}`);
}
if (new URL(APP).username !== 'eve_app' || new URL(MCP).username !== 'mcp_prod') {
  throw new Error('APP_DB_URL must log in as eve_app and MCP_DB_URL as mcp_prod');
}

// The app modules read DATABASE_URL lazily; point them at the eve_app role before importing.
process.env.DATABASE_URL = POOL ?? APP;
process.env.DATABASE_URL_UNPOOLED = APP;
process.env.RESEND_API_KEY = 'intercepted';
delete process.env.DEV_LOGIN_EMAIL;
delete process.env.DEV_LOGIN_CODE;

const mails: Array<Record<string, unknown>> = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith('https://api.resend.com/')) {
    mails.push(JSON.parse(String(init?.body ?? '{}')));
    return Response.json({ id: `mail-${mails.length}` });
  }
  if (url.startsWith('https://api.kite.trade/')) return Response.json({ status: 'success', data: true });
  if (url.startsWith(process.env.KITE_MCP_URL!)) return realFetch(input, init);
  throw new Error(`unexpected network request: ${url}`);
};

let passed = 0;
const failures: string[] = [];
async function check(name: string, fn: () => Promise<unknown>) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failures.push(name); console.log(`  FAIL ${name}\n       ${(e as Error).message}`); }
}
async function denied(c: Client, sql: string) {
  await assert.rejects(c.query(sql), /permission denied|must be owner/);
}

const admin = new Client({ connectionString: ADMIN });
const mcp = new Client({ connectionString: MCP });
const app = new Client({ connectionString: APP });
await Promise.all([admin.connect(), mcp.connect(), app.connect()]);

const email = `roles-check-${Date.now()}@example.com`;
const watchId = `roles-check-${randomUUID()}`;
let userId = '';
let threadId = '';
const control = (await admin.query(`SELECT enabled FROM eve.notification_control WHERE id=1`)).rows[0]?.enabled;

try {
  console.log('roles');
  await check('search_path comes from the role (no URL option)', async () => {
    assert.equal((await app.query('SHOW search_path')).rows[0].search_path, 'prod');
    if (POOL) {
      const pooled = new Client({ connectionString: POOL });
      await pooled.connect();
      try { assert.equal((await pooled.query('SHOW search_path')).rows[0].search_path, 'prod'); }
      finally { await pooled.end(); }
    }
    assert.equal((await mcp.query('SHOW search_path')).rows[0].search_path, 'prod');
  });

  console.log('app as eve_app — real server code');
  const { requestOtp, verifyOtp } = await import('../lib/server/otp');
  await check('request + verify OTP creates prod.users / prod.otps rows', async () => {
    assert.equal((await requestOtp(email)).existingAccount, false);
    const code = String(mails.at(-1)?.subject ?? '').slice(0, 6);
    assert.match(code, /^\d{6}$/);
    const r = await verifyOtp(email, code);
    assert.equal(r.isNewAccount, true);
    userId = r.userId;
  });

  const { storeSession, brokerStatus, disconnect } = await import('../lib/server/broker');
  await check('Login with Kite upserts prod.broker_connections', async () => {
    await storeSession(userId, { userId: 'ZZ0001', userName: 'Roles Check', accessToken: 'tok-1' });
    await storeSession(userId, { userId: 'ZZ0001', userName: 'Roles Check', accessToken: 'tok-2' });
    assert.equal((await brokerStatus(userId)).status, 'active');
  });

  const { accessTokenFor, dropGrant } = await import('../agent/lib/mcp/oauth');
  await check('silent MCP grant: app writes eve.mcp_grants, MCP writes its oauth tables', async () => {
    const token = await accessTokenFor(userId);
    assert.ok(token.length > 20);
    const n = (await admin.query(`SELECT count(*)::int n FROM eve.mcp_grants WHERE user_id=$1`, [userId])).rows[0].n;
    assert.equal(n, 1);
  });

  console.log('MCP as mcp_prod — the statements its watcher loop runs');
  await admin.query(`UPDATE eve.notification_control SET enabled=true WHERE id=1`);
  await check('insert watcher → trigger writes eve.watcher_observations as mcp_prod', async () => {
    await mcp.query(`INSERT INTO watchers(id,user_id,symbol,label,script,market,check_every_s,status,expires_at)
      VALUES ($1,$2,'TCS','roles check','print(1)','NSE',60,'ARMED',now()+interval '1 day')`, [watchId, userId]);
    const n = (await admin.query(`SELECT count(*)::int n FROM eve.watcher_observations WHERE watcher_id=$1`, [watchId])).rows[0].n;
    assert.equal(n, 1);
  });
  await check('watcher → ERROR queues eve.notification_jobs as mcp_prod', async () => {
    await mcp.query(`UPDATE watchers SET status='ERROR', last_error='boom', updated_at=now() WHERE id=$1`, [watchId]);
    await mcp.query(`UPDATE watchers SET status='ARMED', last_error=NULL WHERE id=$1`, [watchId]);
  });
  await check('watcher fire → eve.notification_jobs alert as mcp_prod', async () => {
    await mcp.query(`INSERT INTO watcher_fires(id,watcher_id,value,detail) VALUES ($1,$2,'101','crossed')`, [`${watchId}-f1`, watchId]);
    const kinds = (await admin.query(`SELECT kind FROM eve.notification_jobs WHERE subject_id=$1 ORDER BY kind`, [watchId])).rows.map((r) => r.kind);
    assert.deepEqual(kinds, ['watcher-alert', 'watcher-stopped']);
  });
  await check('MCP reads eve.notification_control', async () => {
    await mcp.query(`SELECT enabled FROM eve.notification_control WHERE id=1`);
  });
  await check('MCP migrator can create + drop tables in prod (schema owner)', async () => {
    await mcp.query(`CREATE TABLE IF NOT EXISTS roles_check_tmp (id int)`);
    await mcp.query(`DROP TABLE roles_check_tmp`);
  });

  console.log('app as eve_app — watchers, threads, notifications');
  const { listWatches, mutateWatch } = await import('../lib/server/watches');
  await check('list + pause + resume watcher (UPDATE prod.watchers fires the trigger as eve_app)', async () => {
    assert.equal((await listWatches(userId)).length, 1);
    await mutateWatch(userId, watchId, 'pause');
    await mutateWatch(userId, watchId, 'resume');
  });
  await check('Kite disconnect pauses watchers', async () => {
    await disconnect(userId);
    assert.equal((await brokerStatus(userId)).status, 'disconnected');
  });
  const { listThreads, getThread, deleteThread } = await import('../lib/server/threads');
  await check('threads: insert / list / get / delete', async () => {
    threadId = (await app.query(`INSERT INTO eve.threads(eve_session_id,user_id,title) VALUES ($1,$2,'roles') RETURNING id`, [`ses-${randomUUID()}`, userId])).rows[0].id;
    assert.ok((await listThreads(userId)).some((t) => t.id === threadId));
    await getThread(userId, threadId);
    await deleteThread(userId, threadId);
  });
  const { deliverNotifications } = await import('../lib/server/notifications/worker');
  await check('notification worker delivers the alert and marks the fire emailed', async () => {
    // A weekday morning IST, inside the delivery window (same instant the v11 check uses).
    const report = await deliverNotifications(new Date('2026-12-01T10:00:00+05:30'));
    assert.equal(report.enabled, true);
    assert.equal(report.failed, 0, 'a delivery failed (permission?)');
    assert.ok(report.sent >= 1, `nothing sent: ${JSON.stringify(report)}`);
    const fire = (await admin.query(`SELECT emailed FROM prod.watcher_fires WHERE id=$1`, [`${watchId}-f1`])).rows[0];
    assert.equal(fire.emailed, true);
  });
  await check('logout drops the grant', async () => {
    await dropGrant(userId);
  });

  console.log('lanes — each role is refused outside its own');
  await check('eve_app cannot read the MCP OAuth tables', () => denied(app, `SELECT 1 FROM oauth_tokens LIMIT 1`));
  await check('eve_app cannot delete users', () => denied(app, `DELETE FROM users WHERE false`));
  await check('eve_app cannot write watcher_fires', () => denied(app, `INSERT INTO watcher_fires(id,watcher_id) VALUES ('x','x')`));
  await check('eve_app cannot create tables in prod', () => denied(app, `CREATE TABLE prod.nope (id int)`));
  await check('eve_app cannot alter eve tables (DDL stays with doadmin)', () => denied(app, `ALTER TABLE eve.threads ADD COLUMN nope int`));
  await check('mcp_prod cannot read chat messages', () => denied(mcp, `SELECT 1 FROM eve.messages LIMIT 1`));
  await check('mcp_prod cannot read eve.mcp_grants', () => denied(mcp, `SELECT 1 FROM eve.mcp_grants LIMIT 1`));
  await check('mcp_prod cannot create tables in eve', () => denied(mcp, `CREATE TABLE eve.nope (id int)`));
} finally {
  await admin.query(`UPDATE eve.notification_control SET enabled=$1 WHERE id=1`, [control ?? false]);
  if (userId) {
    await admin.query(`DELETE FROM eve.notification_jobs WHERE user_id=$1`, [userId]);
    await admin.query(`DELETE FROM eve.watcher_observations WHERE watcher_id=$1`, [watchId]);
    await admin.query(`DELETE FROM prod.watcher_fires WHERE watcher_id=$1`, [watchId]);
    await admin.query(`DELETE FROM prod.watchers WHERE id=$1`, [watchId]);
    await admin.query(`DELETE FROM prod.broker_connections WHERE user_id=$1`, [userId]);
    await admin.query(`DELETE FROM prod.oauth_tokens WHERE user_id=$1`, [userId]).catch(() => {});
    await admin.query(`DELETE FROM prod.users WHERE id=$1`, [userId]);
  }
  await admin.query(`DELETE FROM prod.otps WHERE email=$1`, [email]);
  await Promise.all([admin.end(), mcp.end(), app.end()]);
}

console.log(`\n${passed}/${passed + failures.length} passed${failures.length ? ` — FAILED: ${failures.join('; ')}` : ''}`);
process.exit(failures.length ? 1 : 0);
