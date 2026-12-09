import { defineDynamic, defineTool } from 'eve/tools';
import { z } from 'zod';
import { callKiteTool } from '#lib/mcp/call.js';
import { dataSourceFor, type DataSourceContext } from '#lib/data-source.js';

async function resolve(ctx: DataSourceContext) {
  // Kite chats only: an NSE chat (agent/lib/data-source.ts) never sees this tool.
  if ((await dataSourceFor(ctx)) !== 'kite') return null;
  return defineTool({
    description:
      "Whether the user's Zerodha (Kite) access is usable right now: signed-in email, broker status (active / " +
      'token_expired / not connected), the session expiry and the app link. Call it when a run_python result mentions ' +
      'TokenExpired or "not connected", or before answering an account question after a long gap.',
    inputSchema: z.object({}),
    async execute(_input, ctx) {
      return callKiteTool(ctx, 'auth_status', {});
    },
  });
}

// Re-resolved every turn as well, so chats created before data sources existed keep their tools.
export default defineDynamic({
  events: {
    'session.started': (_event, ctx) => resolve(ctx),
    'turn.started': (_event, ctx) => resolve(ctx),
  },
});
