import { eq } from 'drizzle-orm';
import { db } from './db/client';
import { threads } from './db/schema';

/**
 * Where a chat's market data comes from, chosen on the new-chat composer and
 * fixed at the first message:
 *  - `kite` — the user's Kite session through the main MCP (`kite__*` tools);
 *  - `nse`  — /markets' own NSE feed through the MCP's /nse server
 *             (`nse__*` tools, 15 minutes delayed, no broker login).
 *
 * The app proxy is the only writer: it stores the choice on the thread row and
 * sends it to eve as the `x-zap-data-source` header, which the channel's
 * proxy-secret auth turns into the `dataSource` auth attribute. eve keeps the
 * creating request's auth as `session.auth.initiator`, so every turn of the
 * session resolves the same source without a database read.
 */
export type DataSource = 'kite' | 'nse';

export const DATA_SOURCES: readonly DataSource[] = ['kite', 'nse'];
export const DATA_SOURCE_HEADER = 'x-zap-data-source';
export const DATA_SOURCE_ATTRIBUTE = 'dataSource';

export function parseDataSource(value: unknown): DataSource | null {
  return typeof value === 'string' && (DATA_SOURCES as readonly string[]).includes(value) ? (value as DataSource) : null;
}

type Auth = { readonly attributes: Readonly<Record<string, string | readonly string[]>> } | null | undefined;

export interface DataSourceContext {
  readonly session: {
    readonly id: string;
    readonly auth: { readonly initiator: Auth; readonly current: Auth };
  };
}

function fromAuth(auth: Auth): DataSource | null {
  return parseDataSource(auth?.attributes?.[DATA_SOURCE_ATTRIBUTE]);
}

/**
 * The session's data source: the creating request's attribute, else the
 * current request's, else the stored thread row (a session the proxy did not
 * start, e.g. a resumed one), else `kite`, today's behaviour.
 */
export async function dataSourceFor(ctx: DataSourceContext): Promise<DataSource> {
  const fromRequest = fromAuth(ctx.session.auth.initiator) ?? fromAuth(ctx.session.auth.current);
  if (fromRequest) return fromRequest;
  try {
    const row = await db().query.threads.findFirst({
      columns: { dataSource: true },
      where: eq(threads.eveSessionId, ctx.session.id),
    });
    return parseDataSource(row?.dataSource) ?? 'kite';
  } catch {
    return 'kite';
  }
}
