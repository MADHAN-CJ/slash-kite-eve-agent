import { timingSafeEqual } from 'node:crypto';
import { retentionEnabled, runRetention } from '@/lib/server/retention';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(`Bearer ${secret ?? ''}`);
  const provided = Buffer.from(req.headers.get('authorization') ?? '');
  if (!secret || secret.length < 32 || expected.length !== provided.length || !timingSafeEqual(expected, provided)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!retentionEnabled()) return Response.json({ enabled: false, applied: false });
  try {
    return Response.json(await runRetention(true), { headers: { 'cache-control': 'no-store' } });
  } catch {
    // Never return database errors, which can contain stored personal data.
    return Response.json({ error: 'Retention cleanup failed' }, { status: 500 });
  }
}
