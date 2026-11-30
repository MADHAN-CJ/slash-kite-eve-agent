import type { Cost, Usage } from './types';

/**
 * Server-side cost computation for persisted assistant turns (plan §4.1: the
 * client only formats money, never derives it). The price follows the model
 * the agent runs on — `AGENT_MODEL`, the same switch agent/agent.ts reads — so
 * changing the variant changes the credits maths with it. Rows persisted
 * earlier keep the cost computed at the rate of their day (forward-only).
 */

/** $/MTok list rates (Claude API, 2026-11): input, output, cache read, cache write. */
const PRICES: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  'claude-opus-5-5': { input: 4.0, output: 20.0, cacheRead: 0.2, cacheWrite: 5.0 },
  'claude-opus-5': { input: 5.0, output: 25.0, cacheRead: 0.5, cacheWrite: 6.25 },
  'claude-sonnet-5-5': { input: 2.0, output: 10.0, cacheRead: 0.1, cacheWrite: 2.5 },
  'claude-sonnet-5': { input: 2.0, output: 10.0, cacheRead: 0.2, cacheWrite: 2.5 },
  // Haiku 5.5: these rates hold for prompts up to 100K tokens ($0.50 / $2.50 beyond).
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  'claude-haiku-4-5': { input: 1.0, output: 5.0, cacheRead: 0.1, cacheWrite: 1.25 },
};
const DEFAULT_MODEL = 'claude-sonnet-5-5';

/** The model whose price applies: AGENT_MODEL when it is priced here, else the default's. */
export function pricedModel(): string {
  const id = process.env.AGENT_MODEL?.trim();
  return id && PRICES[id] ? id : DEFAULT_MODEL;
}

/**
 * Build the persisted Cost object from a turn's summed usage. Returns null when
 * there is no usable usage (errored turns) — the UI then shows no cost line.
 * `inputTokens` follows the AI-SDK convention of being inclusive of cache
 * read/write tokens; guard for the exclusive convention anyway.
 */
export function costForUsage(usage: Usage | undefined): Cost | null {
  if (!usage) return null;
  const input = usage.inputTokens ?? 0;
  const output = usage.outputTokens ?? 0;
  const cacheRead = usage.cacheReadTokens ?? 0;
  const cacheWrite = usage.cacheWriteTokens ?? 0;
  if (input + output + cacheRead + cacheWrite === 0) return null;

  let uncached = input - cacheRead - cacheWrite;
  if (uncached < 0) uncached = input;

  const model = pricedModel();
  const PRICE = PRICES[model] ?? PRICES[DEFAULT_MODEL];
  const breakdown = {
    input: (uncached * PRICE.input) / 1e6,
    output: (output * PRICE.output) / 1e6,
    cacheRead: (cacheRead * PRICE.cacheRead) / 1e6,
    cacheWrite: (cacheWrite * PRICE.cacheWrite) / 1e6,
  };
  return {
    currency: 'USD',
    model,
    total: breakdown.input + breakdown.output + breakdown.cacheRead + breakdown.cacheWrite,
    breakdown,
  };
}
