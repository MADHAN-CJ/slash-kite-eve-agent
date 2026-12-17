import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { resolveMcpToken } from './token.js';

/**
 * One call to the /markets Kite MCP on behalf of the signed-in user, from a
 * directly declared eve tool (agent/tools/kite__*.ts). This replaces the
 * `kite` connection: the model sees the tools immediately instead of paying a
 * `connection_search` round every chat. Same server, same bearer (the user's
 * own grant via resolveMcpToken — it never enters the model), same result
 * shape the connection produced (structuredContent when the tool declares
 * one, else the raw MCP result with its `content` and `isError`), so the
 * answer model, the watcher-link hook and the tests read it unchanged.
 */
const MCP_BASE = (process.env.KITE_MCP_URL ?? 'https://mcp.slash.markets').replace(/\/$/, '');

/**
 * The MCP's two servers: `/` = Kite (the user's Zerodha session) and `/nse` =
 * /markets' NSE data feed (no broker login). One OAuth grant serves both.
 */
const SERVER_URL = { kite: `${MCP_BASE}/`, nse: `${MCP_BASE}/nse` } as const;
export type McpServer = keyof typeof SERVER_URL;

type CallContext = { session: { id: string }; abortSignal?: AbortSignal };

export function callKiteTool(ctx: CallContext, name: string, args: Record<string, unknown>, timeoutMs = 200_000): Promise<unknown> {
  return callMcpTool('kite', ctx, name, args, timeoutMs);
}

export function callNseTool(ctx: CallContext, name: string, args: Record<string, unknown>, timeoutMs = 200_000): Promise<unknown> {
  return callMcpTool('nse', ctx, name, args, timeoutMs);
}

async function callMcpTool(
  server: McpServer,
  ctx: CallContext,
  name: string,
  args: Record<string, unknown>,
  timeoutMs: number,
): Promise<unknown> {
  const token = await resolveMcpToken(ctx);
  const client = new Client({ name: 'slash-kite-eve-agent', version: '1' });
  const transport = new StreamableHTTPClientTransport(new URL(SERVER_URL[server]), {
    requestInit: { headers: { authorization: `Bearer ${token}` } },
  });
  try {
    await client.connect(transport);
    const result = (await client.callTool({ name, arguments: args }, undefined, { timeout: timeoutMs, signal: ctx.abortSignal })) as {
      content?: unknown;
      structuredContent?: unknown;
      isError?: boolean;
    };
    if (result.isError) {
      // The connection surfaced MCP errors as tool errors; keep that so the UI's
      // error path (TokenExpired, tracebacks) still applies.
      throw new Error(textOf(result.content) || `${name} failed`);
    }
    return result.structuredContent ?? result;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (/fetch failed|ECONNREFUSED|ENOTFOUND|timed? ?out|socket/i.test(message) && !/TokenExpired/i.test(message)) {
      throw new Error(`MCP_UNAVAILABLE: ${message}`);
    }
    throw e;
  } finally {
    await transport.close().catch(() => {});
  }
}

function textOf(content: unknown): string {
  if (!Array.isArray(content)) return '';
  return content
    .map((c) => (c && typeof c === 'object' && typeof (c as { text?: unknown }).text === 'string' ? (c as { text: string }).text : ''))
    .filter(Boolean)
    .join('\n');
}
