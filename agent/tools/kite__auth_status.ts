import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { callKiteTool } from '#lib/mcp/call.js';

export default defineTool({
  description:
    "Whether the user's Zerodha (Kite) access is usable right now: signed-in email, broker status (active / " +
    'token_expired / not connected), the session expiry and the app link. Call it when a run_python result mentions ' +
    'TokenExpired or "not connected", or before answering an account question after a long gap.',
  inputSchema: z.object({}),
  async execute(_input, ctx) {
    return callKiteTool(ctx, 'auth_status', {});
  },
});
