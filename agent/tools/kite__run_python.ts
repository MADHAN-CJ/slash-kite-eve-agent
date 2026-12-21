import { defineTool } from 'eve/tools';
import { z } from 'zod';
import { callKiteTool } from '#lib/mcp/call.js';
import { KITE_CHANNEL } from '#lib/mcp/channel.js';

/** Direct tool for the Kite MCP's run_python (see agent/lib/mcp/call.ts). */
export default defineTool({
  description:
    "Run a complete Python 3 script in the /markets sandbox against the user's Zerodha (Kite) data and return what it " +
    'printed. The ONLY way to get account or market numbers: positions, holdings, funds, orders, trades, mutual funds, ' +
    'GTTs; NSE/BSE/NFO/BFO/MCX/CDS prices, depth, candles, indicators, option chains with greeks, expiries, continuous ' +
    'futures. Start with `import zapkite as z`; one script per question that computes the answer and prints the ' +
    'conclusion (see the instructions for the zapkite API). Scripts time out at 60 s by default.',
  inputSchema: z.object({
    code: z.string().min(1).describe('The complete Python script.'),
    timeout_seconds: z.number().int().min(1).max(180).optional().describe('Wall-clock limit (default 60, max 180).'),
  }),
  async execute({ code, timeout_seconds }, ctx) {
    const args: Record<string, unknown> = { code, channel: KITE_CHANNEL };
    if (timeout_seconds) args.timeout_seconds = timeout_seconds;
    return callKiteTool(ctx, 'run_python', args, ((timeout_seconds ?? 60) + 20) * 1000);
  },
});
