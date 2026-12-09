import { defineDynamic, defineSkill } from 'eve/skills';
import { dataSourceFor } from '#lib/data-source.js';
import { NSE_SKILL } from '#lib/generated/agent-text.js';

/** The long-form slashnse guide, advertised in NSE chats only (agent/lib/data-source.ts). */
export default defineDynamic({
  events: {
    'session.started': async (_event, ctx) => ((await dataSourceFor(ctx)) === 'nse' ? defineSkill(NSE_SKILL) : null),
    'turn.started': async (_event, ctx) => ((await dataSourceFor(ctx)) === 'nse' ? defineSkill(NSE_SKILL) : null),
  },
});
