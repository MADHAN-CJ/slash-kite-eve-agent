import { after } from 'next/server';
import { captureServerError } from '@/agent/lib/analytics';
import { safeErrorMessage } from '@/agent/lib/safe-error';

/**
 * Log + report an unexpected server error from a Next route handler (go-live 6.2/6.3).
 * The log line and the PostHog exception both carry the SCRUBBED message only. The capture runs
 * after the response (`after`); outside a request scope it is sent fire-and-forget instead.
 */
export function reportServerError(error: unknown, where: string, req?: Request, userId?: string | null): void {
  console.error(`[${where}] unhandled error:`, safeErrorMessage(error));
  let path: string | undefined;
  try {
    path = req ? new URL(req.url).pathname : undefined;
  } catch {
    path = undefined;
  }
  const send = () => captureServerError(error, { where, userId, path, method: req?.method });
  try {
    after(send);
  } catch {
    void send();
  }
}
