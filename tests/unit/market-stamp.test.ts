import { describe, expect, it } from 'vitest';
import { buildAnswer, extractSourceLine, marketOf, marketText } from '@/lib/v2/answer-model';
import { stdoutOf } from '@/components/charts/chart-line';

const STAMP = '{"now_ist":"2026-12-18T15:35:00+05:30","source":"slash-api","NSE":"closed (hours 09:15-15:30)","BSE":"closed (hours 09:15-15:30)","NFO":"open until 15:45","BFO":"open until 15:45","CDS":"open until 17:00","BCD":"open until 17:00","MCX":"open until 23:55"}';
const RESULT = `exit_code=0 duration=142ms\n--- market ---\n${STAMP}\n--- stdout ---\n{"ltp": 25900.5}\n@@source {"dataset":"Quote","symbol":"NFO:NIFTY25DECFUT","rows":1}`;

describe('the MCP market stamp', () => {
  it('is read from between the head and stdout, and stdout parsing is untouched by it', () => {
    const m = marketOf(RESULT);
    expect(m?.NFO).toBe('open until 15:45');
    expect(m?.source).toBe('slash-api');
    const out = stdoutOf(RESULT);
    expect(out).not.toContain('--- market ---');
    expect(extractSourceLine(out).meta?.rows).toBe(1);
    expect(marketOf('exit_code=0 duration=1ms\n--- stdout ---\nx')).toBeNull();
    expect(marketOf('--- market ---\nnot json\n--- stdout ---\n')).toBeNull();
  });

  it('renders as a short receipt line without the hours parenthetical', () => {
    expect(marketText(marketOf(RESULT))).toBe('NSE closed · NFO open until 15:45 · MCX open until 23:55');
    expect(marketText(null)).toBe('');
    expect(marketText({ NSE: 'closed (Christmas)', NFO: 'closed (Christmas)' })).toBe('NSE closed (Christmas) · NFO closed (Christmas)');
  });

  it('lands on the answer model from the latest script', () => {
    const tool = (callId: string, text: string) => ({ callId, toolName: 'kite__run_python', state: 'ok' as const, input: { code: '# step' }, output: { content: [{ type: 'text', text }] } });
    const a = buildAnswer({ text: 'Nifty is at 25,900.', tools: [tool('c1', RESULT)], streaming: false });
    expect(a.market?.NFO).toBe('open until 15:45');
    expect(a.sources[0]?.rows).toBe(1);
    const later = RESULT.replace('"NFO":"open until 15:45"', '"NFO":"closed (hours 09:15-15:45)"');
    const b = buildAnswer({ text: 'x', tools: [tool('c1', RESULT), tool('c2', later)], streaming: false });
    expect(b.market?.NFO).toBe('closed (hours 09:15-15:45)');
    expect(buildAnswer({ text: 'x', tools: [], streaming: false }).market).toBeNull();
  });
});
