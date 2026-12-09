import { defineDynamic, defineTool } from 'eve/tools';
// import { always } from 'eve/tools/approval'; // see `approval` below
import { z } from 'zod';
import { callKiteTool } from '#lib/mcp/call.js';
import { dataSourceFor, type DataSourceContext } from '#lib/data-source.js';

/**
 * Creates the watcher at once (user decision 2026-11-30 — replaces plan-v2 D8's
 * confirm card): the app shows it as a "Watching" card with a link to Watchers,
 * where the user pauses or cancels it. Same as the MCP used from Claude / ChatGPT.
 */
async function resolve(ctx: DataSourceContext) {
  // Kite chats only: an NSE chat (agent/lib/data-source.ts) never sees this tool.
  if ((await dataSourceFor(ctx)) !== 'kite') return null;
  return defineTool({
    description:
      'Create a market watcher: a background check that runs a Python script on a schedule during that market\'s hours ' +
      "(NSE/BSE/NFO/BFO 09:15–15:30, CDS 09:00–17:00, MCX 09:00–23:30 IST, Mon–Fri) with the user's Kite data, and " +
      'EMAILS the user when its condition BECOMES true. Use it when the user asks to be alerted, notified or watched ' +
      'about a market condition (price level, indicator cross, OI change). `script` runs in the same sandbox as ' +
      'run_python (`import zapkite as z`) once every `check_every_minutes`, so keep it cheap: one or two API calls, ' +
      'keys resolved now and hard-coded. Its LAST printed line MUST be exactly one JSON object ' +
      '{"met": <bool>, "value": <number, optional>, "detail": "<short note, optional>"}; nothing after it. It is ' +
      'dry-run once at creation and rejected (with the output) if that contract breaks. `market` is auto-detected ' +
      '(MCX for commodities, CDS for currency, else NSE); pass NSE, BSE, NFO, BFO, MCX, CDS or BCD to override.',
    inputSchema: z.object({
      symbol: z.string().min(1).describe('The instrument the rule is about, e.g. RELIANCE, NIFTY, GOLD.'),
      label: z.string().min(1).describe("The rule in the user's words with the level in it, e.g. \"15-min candle closes below 2,912\"."),
      script: z.string().min(1).describe('The check script; last printed line = the {"met", "value", "detail"} JSON object.'),
      check_every_minutes: z.number().int().min(1).optional().describe('Schedule (default 1).'),
      expires_in_days: z.number().int().min(1).optional().describe('Lifetime (default 30).'),
      market: z.string().optional().describe('auto (default) or NSE, BSE, NFO, BFO, MCX, CDS, BCD.'),
    }),
    // approval: always(), // plan-v2 D8 confirm card — off since 2026-11-30 (starts immediately)
    async execute(input, ctx) {
      const args: Record<string, unknown> = { symbol: input.symbol, label: input.label, script: input.script };
      if (input.check_every_minutes) args.check_every_minutes = input.check_every_minutes;
      if (input.expires_in_days) args.expires_in_days = input.expires_in_days;
      if (input.market) args.market = input.market;
      return callKiteTool(ctx, 'create_watcher', args);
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
