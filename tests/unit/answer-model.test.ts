import { describe, expect, it } from 'vitest';
import { buildAnswer, cleanText, commentInCode, durationOf, extractSourceLine, normalizeActivity, statusLine, symbolInCode, withoutFollowups } from '@/lib/v2/answer-model';
import { storedAnswer } from '@/lib/v2/answer-parts';
import { followupsOf, levelsHtml } from '@/components/v2/chat/ui-blocks';
import { NO_DATA_TOOLS, RELIANCE_TOOLS } from '@/lib/v2/lab-replay';

describe('script output lines', () => {
  it('reads the @@source line in either order with @@chart', () => {
    const src = '{"dataset":"Price history","symbol":"RELIANCE","rows":60,"values":[["Last","2,948"]]}';
    const a = extractSourceLine(`x: 1\n@@source ${src}\n@@chart {"type":"candles","rows":[]}`);
    const b = extractSourceLine(`x: 1\n@@chart {"type":"candles","rows":[]}\n@@source ${src}`);
    expect(a.meta?.rows).toBe(60);
    expect(b.meta?.symbol).toBe('RELIANCE');
    expect(a.text).toContain('@@chart');
    expect(a.text).not.toContain('@@source');
    expect(extractSourceLine('plain\noutput').meta).toBeNull();
    expect(extractSourceLine('x\n@@source not json').meta).toBeNull();
  });

  it('reads the runner head, the symbol and the comment from a script', () => {
    expect(durationOf('exit_code=0 duration=142ms\n--- stdout ---\nok')).toBe(142);
    expect(symbolInCode('q = z.quote(["NSE:INFY"])')).toBe('NSE:INFY');
    expect(symbolInCode('s = z.resolve_symbol("tcs")')).toBe('TCS');
    expect(commentInCode('# Get the last 60 daily candles for RELIANCE.\nx=1')).toBe('Get the last 60 daily candles for RELIANCE');
    expect(commentInCode('x=1')).toBe('');
  });

  it('keeps the component blocks and drops the rest', () => {
    const t = 'A\n\n```ui:levels\n{}\n```\n\n```ui:sources\n[]\n```\n\n@@chart {}\n\nB';
    const c = cleanText(t);
    expect(c).toContain('ui:levels');
    expect(c).not.toContain('ui:sources');
    expect(c).not.toContain('@@chart');
    expect(followupsOf('x\n\n```ui:followups\n["a","b"]\n```')).toEqual(['a', 'b']);
    expect(levelsHtml({ symbol: 'X', price: 10, levels: [{ label: 'S', price: 9, kind: 'support' }] })).toContain('lr2 now');
  });

  it('leaves the suggested questions out of copied text and changes nothing else', () => {
    const fu = '```ui:followups\n["Show the weekly levels","Compare with Nifty"]\n```';
    const answer = '**Up 2%**\n\n```ui:levels\n{"price":10}\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```python\nx = 1\n```';
    expect(withoutFollowups(`${answer}\n\n${fu}`)).toBe(answer);
    expect(withoutFollowups(answer)).toBe(answer);
    expect(withoutFollowups(`A\n\n${fu}\n\nB`)).toBe('A\n\nB');
    expect(withoutFollowups(`${answer}\n\n\`\`\`ui:followups\n["Show the`)).toBe(answer);
    expect(withoutFollowups(fu)).toBe('');
  });
});

describe('the answer model', () => {
  it('turns the Reliance run into two sources, a plan and a receipt', () => {
    const m = buildAnswer({ text: 'Hello', tools: RELIANCE_TOOLS, streaming: false });
    expect(m.status).toBe('done');
    expect(m.sources.map((s) => [s.n, s.dataset, s.symbol, s.rows, s.ms])).toEqual([
      [1, 'Price history', 'RELIANCE', 60, 142],
      [2, 'Quote', 'RELIANCE', 1, 88],
    ]);
    expect(m.steps.map((s) => s.label)).toEqual(['Get the last 60 daily candles for RELIANCE', 'Compare them with today’s price']);
    expect(m.steps[0].detail).toBe('python · RELIANCE 1D · 60 candles');
    expect(m.rows).toBe(61);
    expect(m.ms).toBe(230);
    expect(m.asOf).toBe('14:32:05');
    expect(m.tokensSent).toBeGreaterThan(8);
    expect(statusLine(m)).toBe('Ran next to the data · 2 requests · 230 ms');
  });

  it('knows the live phases', () => {
    expect(statusLine(buildAnswer({ text: '', tools: [], streaming: true }))).toBe('Making a plan…');
    const running = buildAnswer({ text: '', tools: [{ ...RELIANCE_TOOLS[0], output: undefined, state: 'running' }], streaming: true });
    expect(statusLine(running)).toBe('Step 1 of 1…');
    expect(statusLine(buildAnswer({ text: 'Some', tools: RELIANCE_TOOLS, streaming: true }))).toBe('Writing the answer…');
  });

  it('marks stopped, timed out, interrupted and no-data runs', () => {
    const stopped = buildAnswer({ text: 'Half', tools: [{ ...RELIANCE_TOOLS[0], output: undefined, state: 'running' }], streaming: false, stopped: true });
    expect(stopped.status).toBe('stopped');
    expect(stopped.steps[0].status).toBe('stopped');
    expect(statusLine(buildAnswer({ text: '', tools: RELIANCE_TOOLS, streaming: false, error: 'Answer timed out' }))).toBe('Answer timed out');
    const expired = buildAnswer({
      text: '',
      tools: [{ callId: 'e', toolName: 'kite__run_python', input: { code: 'x' }, error: 'TokenExpired: log in again', state: 'error' }],
      streaming: false,
      stopped: true,
    });
    expect(expired.kiteExpired).toBe(true);
    expect(statusLine(expired)).toBe('Answer interrupted');
    const none = buildAnswer({ text: 'Nothing', tools: NO_DATA_TOOLS, streaming: false });
    expect(none.noData).toBe(true);
    expect(statusLine(none)).toBe('No market data found · 0 candles');
  });

  it('reads an MCP tool failure delivered as an isError output', () => {
    const a = normalizeActivity({ callId: 'x', toolName: 'kite__run_python', input: { code: '# Get LTP\nx' }, state: 'ok', output: { isError: true, content: [{ type: 'text', text: 'Error executing tool run_python: exit_code=1 duration=37ms\n--- stdout ---\n(empty)\n--- stderr ---\nTokenExpired: log in again' }] } });
    expect(a.state).toBe('error');
    expect(durationOf(a.error ?? '')).toBe(37);
    const m = buildAnswer({ text: '', tools: [a], streaming: false });
    expect(m.sources[0].status).toBe('error');
    expect(m.sources[0].dataset).toBe('Script failed');
    expect(m.sources[0].ms).toBe(37);
    expect(m.kiteExpired).toBe(true);
  });

  it('reduces persisted parts the same way, and treats a web search as a source', () => {
    const m = storedAnswer(
      'Text',
      [
        { type: 'tool_call', toolCallId: 'a', toolName: 'load_skill', input: { name: 'kite-markets' } },
        { type: 'tool_result', toolCallId: 'a', toolName: 'load_skill', output: 'skill text' },
        { type: 'tool_call', toolCallId: 'b', toolName: 'web_search', input: { query: 'nifty news' } },
        { type: 'tool_result', toolCallId: 'b', toolName: 'web_search', output: { results: [{ title: 'T', url: 'https://x.y/z' }] } },
        { type: 'tool_call', toolCallId: 'c', toolName: 'kite__run_python', input: { code: 'print(1)' } },
        { type: 'tool_error', toolCallId: 'c', toolName: 'kite__run_python', error: 'Traceback: boom' },
      ],
      '2026-11-26T09:02:03.000Z',
    );
    expect(m.steps.map((s) => s.label)).toEqual(['Read the zapkite guide', 'Search the web for “nifty news”', 'Run a script next to the data']);
    expect(m.sources.length).toBe(2);
    expect(m.sources[0].kind).toBe('search');
    expect(m.sources[0].values).toEqual([['T', 'https://x.y/z']]);
    expect(m.sources[1].status).toBe('error');
    expect(m.sources[1].asOf).toBe('14:32:03');
  });
});

describe('stored approvals (plan-v2 D8)', () => {
  it('a parked create_watcher with a stored input_request comes back as the pending confirm card', async () => {
    const { storedAnswer } = await import('@/lib/v2/answer-parts');
    const m = storedAnswer(
      '',
      [
        { type: 'tool_call', toolCallId: 'c1', toolName: 'kite__create_watcher', input: { symbol: 'GOLDBEES', label: 'GOLDBEES drops below ₹100', script: 'print(1)', market: 'NSE' } },
        { type: 'input_request', toolCallId: 'c1', toolName: 'kite__create_watcher', requestId: 'req_1', options: [{ id: 'approve', label: 'Approve' }, { id: 'reject', label: 'Reject' }] },
      ],
      new Date().toISOString(),
    );
    expect(m.watcher?.state).toBe('pending');
    expect(m.watcher?.approval).toEqual({ requestId: 'req_1', approveId: 'approve', rejectId: 'reject' });
    expect(m.status).not.toBe('error');
  });
  it('a parked call that was never approved is not shown as a failure', async () => {
    const { storedAnswer } = await import('@/lib/v2/answer-parts');
    const m = storedAnswer('', [{ type: 'tool_call', toolCallId: 'c1', toolName: 'kite__create_watcher', input: { symbol: 'X' } }], new Date().toISOString());
    expect(m.watcher?.state).toBe('failed');
  });
});

describe('a parked ask_question', () => {
  it('becomes a question card: prompt, options (primary kept), free text allowed', async () => {
    const { buildAnswer } = await import('@/lib/v2/answer-model');
    const m = buildAnswer({
      text: '',
      tools: [{ callId: 'q1', toolName: 'ask_question', input: { prompt: 'Which candle do you mean?', options: [{ id: '15m', label: '15-minute candle', style: 'primary' }, { id: '1d', label: 'Daily candle' }], allowFreeform: true }, state: 'awaiting', approval: { requestId: 'req_9', approveId: 'approve', rejectId: 'reject' } }],
      streaming: false,
    });
    expect(m.status).toBe('done');
    expect(m.question).toEqual({ requestId: 'req_9', prompt: 'Which candle do you mean?', options: [{ id: '15m', label: '15-minute candle', primary: true }, { id: '1d', label: 'Daily candle', primary: false }], allowFreeform: true });
    expect(m.steps.length).toBe(0);
    expect(m.text).toBe('');
  });
  it('is restored from history through the mirrored input_request part', async () => {
    const { storedAnswer } = await import('@/lib/v2/answer-parts');
    const m = storedAnswer('', [
      { type: 'input_request', toolCallId: 'q1', toolName: 'ask_question', requestId: 'req_9', options: [{ id: '5m', label: '5-minute candle' }], input: { prompt: 'Which candle?', options: ['5-minute candle'] } },
    ], new Date().toISOString());
    expect(m.question?.prompt).toBe('Which candle?');
    expect(m.question?.options.map((o) => o.label)).toEqual(['5-minute candle']);
    expect(m.status).not.toBe('error');
  });
});

describe('watchers start at once (2026-11-30)', () => {
  const input = { symbol: 'HDFCBANK', label: 'HDFC beats ICICI by 2+ points', script: 'print(1)', check_every_minutes: 15 };
  it('a create_watcher still running reads as starting, not as a confirm card', () => {
    const m = buildAnswer({ text: '', streaming: true, tools: [{ callId: 'c1', toolName: 'kite__create_watcher', input, state: 'running' }] });
    expect(m.watcher?.state).toBe('starting');
    expect(m.watcher?.approval).toBeUndefined();
  });
  it('a created watcher is live', () => {
    const m = buildAnswer({ text: 'Done.', streaming: false, tools: [{ callId: 'c1', toolName: 'kite__create_watcher', input, state: 'ok', output: { created: true, watcher: { id: 'w1', market: 'NSE' } } }] });
    expect(m.watcher?.state).toBe('live');
    expect(m.watcher?.market).toBe('NSE');
  });
  it('a refused create is failed with its reason', () => {
    const m = buildAnswer({ text: '', streaming: false, tools: [{ callId: 'c1', toolName: 'kite__create_watcher', input, state: 'ok', output: { created: false, error: 'dry run broke the contract' } }] });
    expect(m.watcher?.state).toBe('failed');
    expect(m.watcher?.error).toBe('dry run broke the contract');
  });
});

describe('interim narration before a tool call (issue 9)', () => {
  it('liveAnswer drops text from steps that went on to call a tool', async () => {
    const { liveAnswer } = await import('@/lib/v2/answer-parts');
    const message = {
      id: 'm1',
      role: 'assistant',
      parts: [
        { type: 'step-start', stepIndex: 0 },
        { type: 'text', text: 'Use the key/token and explicit dates.', state: 'done', stepIndex: 0 },
        { type: 'dynamic-tool', toolCallId: 'c1', toolName: 'kite__run_python', state: 'output-available', input: { code: '# Option chain\n' }, output: 'ok', stepIndex: 0 },
        { type: 'step-start', stepIndex: 1 },
        { type: 'text', text: 'Nifty 26000 CE OI is 1,36,25,560 units.', state: 'done', stepIndex: 1 },
      ],
    };
    // biome-ignore lint/suspicious/noExplicitAny: minimal eve message shape
    const m = liveAnswer(message as any, { streaming: false });
    expect(m.text).toBe('Nifty 26000 CE OI is 1,36,25,560 units.');
    expect(m.text).not.toContain('Use the key/token');
  });

  it('liveAnswer keeps text when no step index is known (legacy streams)', async () => {
    const { liveAnswer } = await import('@/lib/v2/answer-parts');
    const message = { id: 'm1', role: 'assistant', parts: [{ type: 'text', text: 'Plain reply.', state: 'done' }] };
    // biome-ignore lint/suspicious/noExplicitAny: minimal eve message shape
    const m = liveAnswer(message as any, { streaming: false });
    expect(m.text).toBe('Plain reply.');
  });

  it('isInterimMessage flags only finishReason tool-calls', async () => {
    const { isInterimMessage } = await import('@/agent/lib/db/mirror');
    expect(isInterimMessage({ finishReason: 'tool-calls' })).toBe(true);
    expect(isInterimMessage({ finishReason: 'stop' })).toBe(false);
    expect(isInterimMessage({})).toBe(false);
  });
});

describe('a self-reported "rows":0 under a correct answer (Prefer, Dec 2026)', () => {
  const run = (meta: Record<string, unknown>) => ({
    callId: 'z1',
    toolName: 'kite__run_python',
    input: { code: '# Find the next Sensex expiry\nprint(z.option_expiries("SENSEX")[0])' },
    output: { content: [{ type: 'text', text: `exit_code=0 duration=88ms\n--- stdout ---\n2026-12-18\n@@source ${JSON.stringify(meta)}\n--- stderr ---\n` }] },
    state: 'ok' as const,
    at: '12:32:00',
  });
  it('is not counted for contract lists, quotes or chains', () => {
    const m = buildAnswer({ text: 'The next Sensex expiry is 18 Dec.', tools: [run({ dataset: 'Contracts', symbol: 'SENSEX', rows: 0, values: [['Next expiry', '18 Dec']] })], streaming: false });
    expect(m.sources[0].rows).toBeUndefined();
    expect(m.noData).toBe(false);
    expect(statusLine(m)).toBe('Ran next to the data · 1 request · 88 ms');
    const chain = buildAnswer({ text: 'PCR 0.87', tools: [run({ dataset: 'Option chain', symbol: 'NIFTY', rows: 0, values: [['PCR', '0.87']] })], streaming: false });
    expect(chain.noData).toBe(false);
  });
  it('still means "no market data" for a candle dataset', () => {
    const m = buildAnswer({ text: 'Nothing', tools: [run({ dataset: 'Price history', symbol: 'RELIANCE', interval: '5m', rows: 0 })], streaming: false });
    expect(m.sources[0].rows).toBe(0);
    expect(m.noData).toBe(true);
  });
});
