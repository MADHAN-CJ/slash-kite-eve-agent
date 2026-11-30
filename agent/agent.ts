import { defineAgent } from 'eve';
import { anthropic } from '@ai-sdk/anthropic';

/**
 * Model: `claude-sonnet-5-5` by default; AGENT_MODEL switches it (e.g. an Opus
 * model). Direct LanguageModels carry no gateway catalog metadata, so eve's
 * compaction needs the context window stated explicitly.
 */
const MODEL = process.env.AGENT_MODEL?.trim() || 'claude-sonnet-5-5';
const CONTEXT_WINDOW: Record<string, number> = {
  'claude-sonnet-5-5': 1_000_000,
  'claude-sonnet-5': 1_000_000,
  'claude-opus-5-5': 1_000_000,
  'claude-opus-5': 200_000,
  'claude-haiku-5-5': 1_000_000,
  'claude-haiku-4-5': 200_000,
};

/** Reasoning effort for every turn: AGENT_EFFORT = none | minimal | low | medium | high | xhigh. Default `low` (user decision 2026-11-30: first tool call 2.6→1.8 s, scripts shorter). */
const EFFORTS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh'] as const;
type Effort = (typeof EFFORTS)[number];
const effort = process.env.AGENT_EFFORT?.trim() as Effort | undefined;
const REASONING: Effort = effort && (EFFORTS as readonly string[]).includes(effort) ? effort : 'low';

export default defineAgent({
  // Direct provider (uses ANTHROPIC_API_KEY; no AI Gateway credential needed).
  model: anthropic(MODEL),
  modelContextWindowTokens: CONTEXT_WINDOW[MODEL] ?? 200_000,
  reasoning: REASONING,
});
