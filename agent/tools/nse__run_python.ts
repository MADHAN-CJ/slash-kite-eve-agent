import { defineDynamic, defineTool } from 'eve/tools';
import { z } from 'zod';
import { callNseTool } from '#lib/mcp/call.js';
import { dataSourceFor, type DataSourceContext } from '#lib/data-source.js';

/** run_python on the MCP's /nse server: /markets' own NSE feed, 15 minutes delayed, no Kite login. */
async function resolve(ctx: DataSourceContext) {
  // NSE chats only (agent/lib/data-source.ts).
  if ((await dataSourceFor(ctx)) !== 'nse') return null;
  return defineTool({
    description:
      'Run a complete Python 3 script in the /markets sandbox against /markets\' NSE data feed and return what it ' +
      'printed. The ONLY way to get market numbers in this chat: NSE stocks, NSE indices and NFO index/stock futures ' +
      '— latest prices (15 minutes delayed), today\'s OHLC and change vs NSE\'s official previous close, intraday ' +
      'candles 1–60 min, daily candles with NSE\'s official closes and settlement prices, continuous futures, ' +
      'indicators, instrument lookup, market status and holidays. No broker account, no options. Start with ' +
      '`import slashnse as n`; one script per question that computes the answer and prints the conclusion (see the ' +
      'instructions for the slashnse API). Scripts time out at 60 s by default.',
    inputSchema: z.object({
      code: z.string().min(1).describe('The complete Python script.'),
      timeout_seconds: z.number().int().min(1).max(180).optional().describe('Wall-clock limit (default 60, max 180).'),
    }),
    async execute({ code, timeout_seconds }, ctx) {
      const args: Record<string, unknown> = { code };
      if (timeout_seconds) args.timeout_seconds = timeout_seconds;
      return callNseTool(ctx, 'run_python', args, ((timeout_seconds ?? 60) + 20) * 1000);
    },
  });
}

export default defineDynamic({
  events: {
    'session.started': (_event, ctx) => resolve(ctx),
    'turn.started': (_event, ctx) => resolve(ctx),
  },
});
