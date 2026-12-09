import { defineDynamic, defineSkill } from 'eve/skills';
import { dataSourceFor } from '#lib/data-source.js';
import { KITE_SKILL } from '#lib/generated/agent-text.js';

/** The long-form zapkite guide, advertised in Kite chats only (agent/lib/data-source.ts). */
export default defineDynamic({
  events: {
    'session.started': async (_event, ctx) => ((await dataSourceFor(ctx)) === 'kite' ? defineSkill(KITE_SKILL) : null),
    'turn.started': async (_event, ctx) => ((await dataSourceFor(ctx)) === 'kite' ? defineSkill(KITE_SKILL) : null),
  },
});
