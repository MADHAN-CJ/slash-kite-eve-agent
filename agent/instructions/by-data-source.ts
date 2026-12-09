import { defineDynamic, defineInstructions } from 'eve/instructions';
import { dataSourceFor } from '#lib/data-source.js';
import { KITE_INSTRUCTIONS, NSE_INSTRUCTIONS } from '#lib/generated/agent-text.js';

/**
 * The system prompt follows the chat's data source (agent/lib/data-source.ts):
 * a Kite chat gets prompt-src/kite.md, an NSE chat prompt-src/nse.md. Both are
 * baked into agent/lib/generated/agent-text.ts by `npm run skill:sync`.
 */
export default defineDynamic({
  events: {
    'session.started': async (_event, ctx) =>
      defineInstructions({ markdown: (await dataSourceFor(ctx)) === 'nse' ? NSE_INSTRUCTIONS : KITE_INSTRUCTIONS }),
    'turn.started': async (_event, ctx) =>
      defineInstructions({ markdown: (await dataSourceFor(ctx)) === 'nse' ? NSE_INSTRUCTIONS : KITE_INSTRUCTIONS }),
  },
});
