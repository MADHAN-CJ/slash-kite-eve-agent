import { sql } from 'drizzle-orm';
import { db } from '@/agent/lib/db/client';
import { safeErrorMessage } from '@/agent/lib/safe-error';

export const dynamic = 'force-dynamic';

/**
 * GET /api/health → deep health check for uptime monitoring (go-live 5.2).
 *
 * Unlike /api/eve/v1/health (agent runtime liveness) and the MCP's own /health (process
 * liveness), this proves the two dependencies a user request actually needs:
 *   db  — a real read on `eve.threads` with the app's own role (connection, password, pool and
 *         schema grants all have to work);
 *   mcp — mcp.slash.markets/health answers {"ok":true}.
 * 200 {"ok":true,…} when both pass, 503 naming the failed part otherwise. Public, no data,
 * no error details in the body (they go to the server log). Results are cached per instance
 * for CACHE_MS so the endpoint can't be used to load the database.
 */
const CHECK_TIMEOUT_MS = 5000;
const CACHE_MS = 10_000;
const MCP_URL = (process.env.KITE_MCP_URL ?? 'https://mcp.slash.markets').replace(/\/$/, '');

type Part = 'ok' | 'down';
type Health = { ok: boolean; db: Part; mcp: Part; ms: number };

const cache = globalThis as unknown as { __slashHealth?: { at: number; result: Health } };

function withTimeout<T>(p: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), CHECK_TIMEOUT_MS)),
  ]);
}

async function check(label: string, fn: () => Promise<void>): Promise<Part> {
  try {
    await withTimeout(fn(), label);
    return 'ok';
  } catch (e) {
    console.error(`[health] ${label} down:`, safeErrorMessage(e));
    return 'down';
  }
}

async function run(): Promise<Health> {
  const started = Date.now();
  const [dbPart, mcpPart] = await Promise.all([
    check('db', async () => {
      await db().execute(sql`select 1 from eve.threads limit 1`);
    }),
    check('mcp', async () => {
      const res = await fetch(`${MCP_URL}/health`, { cache: 'no-store', signal: AbortSignal.timeout(CHECK_TIMEOUT_MS) });
      const body = (await res.json().catch(() => null)) as { ok?: unknown } | null;
      if (!res.ok || body?.ok !== true) throw new Error(`HTTP ${res.status}`);
    }),
  ]);
  return { ok: dbPart === 'ok' && mcpPart === 'ok', db: dbPart, mcp: mcpPart, ms: Date.now() - started };
}

export async function GET() {
  const hit = cache.__slashHealth;
  const result = hit && Date.now() - hit.at < CACHE_MS ? hit.result : await run();
  if (result !== hit?.result) cache.__slashHealth = { at: Date.now(), result };
  return Response.json(result, {
    status: result.ok ? 200 : 503,
    headers: { 'cache-control': 'no-store' },
  });
}
