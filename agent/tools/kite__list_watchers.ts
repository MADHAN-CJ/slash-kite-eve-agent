import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { callKiteTool } from '#lib/mcp/call.js';

export default defineTool({
  description: "The user's market watchers (e-mail alerts): id, symbol, rule label, status, last check and value, expiry.",
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    return callKiteTool(ctx, 'list_watchers', {});
  },
});
