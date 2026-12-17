import { timingSafeEqual } from 'node:crypto';
import { errorResponse } from '@/lib/server/auth';

/**
 * Scheduled production redeploy (vercel.json cron, every ~10 days).
 *
 * eve builds its Vercel sandbox template once per build as a NON-persistent sandbox, and
 * Vercel removes idle non-persistent sandboxes after 14 days. A production deployment
 * left alone for two weeks therefore loses its template and every chat fails with
 * `SandboxTemplateNotProvisionedError` (seen live 2026-12-15 → 12-17). A rebuild recreates
 * the template, so this route fires the project's Deploy Hook (VERCEL_DEPLOY_HOOK_URL,
 * branch main) before the 14 days run out. Same CRON_SECRET guard as /api/notifications/run.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(`Bearer ${secret ?? ''}`);
  const provided = Buffer.from(req.headers.get('authorization') ?? '');
  if (!secret || secret.length < 32 || expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const hook = process.env.VERCEL_DEPLOY_HOOK_URL;
  if (!hook) return Response.json({ error: 'VERCEL_DEPLOY_HOOK_URL is not set.' }, { status: 503 });
  try {
    const res = await fetch(hook, { method: 'POST' });
    const body = (await res.json().catch(() => null)) as { job?: { id?: string; state?: string } } | null;
    if (!res.ok) return Response.json({ error: `Deploy hook responded ${res.status}.` }, { status: 502 });
    return Response.json({ ok: true, job: body?.job ?? null }, { headers: { 'cache-control': 'no-store' } });
  } catch (error) {
    return errorResponse(error, req);
  }
}
export const POST = GET;
