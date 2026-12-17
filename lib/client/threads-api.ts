import type { Cost, MessagePart, Role, Usage } from '@/agent/lib/db/types';
import { authHeaders } from './settings';

/**
 * Typed client for the thread REST API (plan Phase 2 routes). Shapes mirror
 * lib/server/threads.ts (kept in sync by hand — they can't be imported here
 * because the server module pulls in the DB client).
 */

export interface ThreadSummary {
  id: string;
  title: string | null;
  eveSessionId: string;
  createdAt: string;
  updatedAt: string;
  /** A turn is running right now. */
  busy: boolean;
  /** The browser key of the draft that started this thread (see Conversation `chatKey`). */
  clientKey: string | null;
  /** Where the chat's market data comes from, fixed at its first message. */
  dataSource: DataSource;
}

/** `kite` = the user's Kite session (real time) · `nse` = /markets' NSE feed (15 minutes delayed, no login). */
export type DataSource = 'kite' | 'nse';

export interface ApiMessage {
  id: string;
  role: Role;
  content: string;
  parts: MessagePart[];
  usage: Usage | null;
  cost: Cost | null;
  createdAt: string;
}

export interface ThreadDetail extends ThreadSummary {
  streamIndex: number;
  messages: ApiMessage[];
  /** V10: `long` = soft note, `full` = the box is replaced (see lib/server/limits.ts). */
  limit: 'long' | 'full' | null;
  /** V10: what a new chat carries over when this one is full. */
  carry: string;
}

async function failure(res: Response): Promise<Error> {
  let detail = res.statusText;
  try {
    const body = (await res.json()) as { error?: string };
    if (typeof body.error === 'string') detail = body.error;
  } catch {
    /* non-JSON body */
  }
  return new Error(detail || `Request failed (${res.status})`);
}

export async function listThreads(): Promise<ThreadSummary[]> {
  const res = await fetch('/api/threads', { headers: authHeaders() });
  if (!res.ok) throw await failure(res);
  const body = (await res.json()) as { threads: ThreadSummary[] };
  return body.threads;
}

export async function renameThread(id: string, title: string): Promise<ThreadSummary> {
  const res = await fetch(`/api/threads/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { ...authHeaders(), 'content-type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  if (!res.ok) throw await failure(res);
  return (await res.json()) as ThreadSummary;
}

export async function getThread(id: string): Promise<ThreadDetail> {
  const res = await fetch(`/api/threads/${encodeURIComponent(id)}`, { headers: authHeaders() });
  if (!res.ok) throw await failure(res);
  return (await res.json()) as ThreadDetail;
}

/** Resolves on 404 too (already gone) — matches the old app's contract. */
export async function deleteThread(id: string): Promise<void> {
  const res = await fetch(`/api/threads/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (res.status === 404) return;
  if (!res.ok) throw await failure(res);
}
