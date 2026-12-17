import { defineDynamic, defineTool } from 'eve/tools';
import { z } from 'zod';
import { callNseTool } from '#lib/mcp/call.js';
import { dataSourceFor, type DataSourceContext } from '#lib/data-source.js';

/** auth_status on the MCP's /nse server: who is signed in (no broker involved). */
async function resolve(ctx: DataSourceContext) {
  if ((await dataSourceFor(ctx)) !== 'nse') return null;
  return defineTool({
    description:
      'Who is signed in to /markets. NSE data needs no Zerodha login; call this only when run_python reports a ' +
      'sign-in problem or the user asks which account is connected.',
    inputSchema: z.object({}),
    async execute(_input, ctx) {
      return callNseTool(ctx, 'auth_status', {});
    },
  });
}

export default defineDynamic({
  events: {
    'session.started': (_event, ctx) => resolve(ctx),
    'turn.started': (_event, ctx) => resolve(ctx),
  },
});
