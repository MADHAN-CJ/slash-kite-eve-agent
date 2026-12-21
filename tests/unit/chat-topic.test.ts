import { describe, expect, it } from 'vitest';
import { CHAT_TOPICS } from '@/agent/lib/analytics-events';
import { MAX_MESSAGES, MAX_MESSAGE_CHARS, MAX_SUMMARY_CHARS, buildPrompt, cleanSummary, parseLabel } from '@/agent/lib/chat-topic';

describe('buildPrompt', () => {
  it('numbers the messages oldest first and flattens whitespace', () => {
    expect(buildPrompt(['Surprise me', 'Backtest a\n  NIFTY   strangle'])).toBe('1. Surprise me\n2. Backtest a NIFTY strangle');
  });

  it('keeps only the newest messages and cuts long ones', () => {
    const many = Array.from({ length: MAX_MESSAGES + 3 }, (_, i) => `message ${i}`);
    const lines = buildPrompt(many).split('\n');
    expect(lines).toHaveLength(MAX_MESSAGES);
    expect(lines[0]).toBe('1. message 3');
    const long = buildPrompt(['x'.repeat(MAX_MESSAGE_CHARS + 500)]);
    expect(long.length).toBe('1. '.length + MAX_MESSAGE_CHARS + 1);
    expect(long.endsWith('…')).toBe(true);
  });

  it('is empty when there is nothing to label', () => {
    expect(buildPrompt([])).toBe('');
    expect(buildPrompt(['  ', '\n'])).toBe('');
  });
});

describe('cleanSummary', () => {
  it('returns one bounded line', () => {
    expect(cleanSummary('Wants a NIFTY\nshort strangle   backtest.')).toBe('Wants a NIFTY short strangle backtest.');
    const out = cleanSummary('a '.repeat(400));
    expect(out.length).toBeLessThanOrEqual(MAX_SUMMARY_CHARS);
    expect(out.endsWith('…')).toBe(true);
  });

  it('removes emails and long digit runs if the model lets one through', () => {
    const out = cleanSummary('Asked by trader.one@example.com about account 1234567890 and NIFTY 26000.');
    expect(out).not.toContain('example.com');
    expect(out).not.toContain('1234567890');
    expect(out).toContain('NIFTY 26000');
  });
});

describe('CHAT_TOPICS', () => {
  it('is a set of unique snake_case labels with a catch-all', () => {
    expect(new Set(CHAT_TOPICS).size).toBe(CHAT_TOPICS.length);
    for (const t of CHAT_TOPICS) expect(t).toMatch(/^[a-z_]+$/);
    expect(CHAT_TOPICS).toContain('other');
  });
});

describe('parseLabel', () => {
  it('accepts a known category and cleans the line', () => {
    expect(parseLabel({ topic: 'backtest', intent_summary: ' Test a NIFTY\nstrangle. ' })).toEqual({
      topic: 'backtest',
      intent_summary: 'Test a NIFTY strangle.',
    });
  });

  it('rejects an unknown category, an empty line or a malformed answer', () => {
    expect(parseLabel({ topic: 'gossip', intent_summary: 'x' })).toBeNull();
    expect(parseLabel({ topic: 'backtest', intent_summary: '  ' })).toBeNull();
    expect(parseLabel({ topic: 'backtest' })).toBeNull();
    expect(parseLabel(undefined)).toBeNull();
  });
});
