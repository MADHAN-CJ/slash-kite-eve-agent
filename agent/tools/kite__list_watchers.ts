import { defineDynamic, defineTool } from 'eve/tools';
import { z } from 'zod';
import { callKiteTool } from '#lib/mcp/call.js';
import { dataSourceFor, type DataSourceContext } from '#lib/data-source.js';

async function resolve(ctx: DataSourceContext) {
  // Kite chats only: an NSE chat (agent/lib/data-source.ts) never sees this tool.
  if ((await dataSourceFor(ctx)) !== 'kite') return null;
  return defineTool({
    description: "The user's market watchers (e-mail alerts): id, symbol, rule label, status, last check and value, expiry.",
    inputSchema: z.object({}),
    async execute(_input, ctx) {
      return callKiteTool(ctx, 'list_watchers', {});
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
