import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { callKiteTool } from '#lib/mcp/call.js';

export default defineTool({
  description: 'The signed-in /markets account: id, name and e-mail (where watcher alerts go).',
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    return callKiteTool(ctx, 'profile', {});
  },
});
