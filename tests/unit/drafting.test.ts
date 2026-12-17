import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { EveMessage } from 'eve/react';
import { statusLine } from '@/lib/v2/answer-model';
import { callTimes, liveAnswer } from '@/lib/v2/answer-parts';
import { draftPreview, MARKER, patchSource } from '../../scripts/patch-eve.mjs';

/** Feeds a JSON input in small chunks, returning the first non-undefined preview and when it came. */
function previewWhileStreaming(json: string, chunk = 5): { preview: string | undefined; at: number } {
  for (let i = chunk; i < json.length + chunk; i += chunk) {
    const p = draftPreview(json.slice(0, i));
    if (p !== undefined) return { preview: p, at: Math.min(i, json.length) };
  }
  return { preview: undefined, at: json.length };
}

describe('draftPreview (the eve patch)', () => {
  it('yields the script comment as soon as its line has streamed', () => {
    const code = '# Check NVDA against your level\nimport zapkite as z\n' + 'print(1)\n'.repeat(200);
    const json = JSON.stringify({ code, timeout_seconds: 60 });
    const { preview, at } = previewWhileStreaming(json);
    expect(preview).toBe('# Check NVDA against your level');
    expect(at).toBeLessThan(60); // long before the 1,800-char script is done
  });

  it('waits on a partial line, a split escape, or an unfinished key', () => {
    expect(draftPreview('{"co')).toBeUndefined();
    expect(draftPreview('{"code":"# Get the last')).toBeUndefined();
    expect(draftPreview('{"code":"# Get\\')).toBeUndefined();
  });

  it('decodes escapes and handles one-line values', () => {
    expect(draftPreview('{"code":"# Say \\"hi\\" \\u20b9\\nx')).toBe('# Say "hi" ₹');
    expect(draftPreview('{"query":"NVDA earnings date"}')).toBe('NVDA earnings date');
    expect(draftPreview('{"code":"x = \\"a\\\\nb\\"\\ny')).toBe('x = "a\\nb"'); // escaped backslash-n is not a line break
  });

  it('gives up (empty) when the first value is not a string', () => {
    expect(draftPreview('{"timeout_seconds":60,"code":"# x\\n')).toBe('');
  });
});

describe('patchSource', () => {
  const fake = 'x;async function emitStreamContent(a,o,s,c){for await(let t of s)switch(t.type){case`reasoning-delta`:await _.flush(),y;}}';

  it('inserts the helper and the two cases once, and is idempotent', () => {
    const { src, changed } = patchSource(fake);
    expect(changed).toBe(true);
    expect(src).toContain(MARKER);
    expect(src).toContain('case`tool-input-start`');
    expect(src).toContain('case`tool-input-delta`');
    expect(src).toContain('let __zapDrafts=new Map;');
    expect(patchSource(src)).toEqual({ src, changed: false });
  });

  it('refuses a source without the anchors (an eve upgrade)', () => {
    expect(() => patchSource('async function emitStreamContent(a,b){}')).toThrow();
  });

  it('is applied to the installed eve', () => {
    const installed = readFileSync('node_modules/eve/dist/src/harness/emission.js', 'utf8');
    expect(installed).toContain(MARKER);
  });
});

describe('liveAnswer with drafting calls', () => {
  const message = (parts: unknown[]): EveMessage =>
    ({ id: 'turn_0:assistant', role: 'assistant', metadata: { status: 'streaming', turnId: 'turn_0' }, parts }) as unknown as EveMessage;
  const drafting = (data: Record<string, unknown>) => ({ type: 'action.drafting', data: { turnId: 'turn_0', sequence: 0, stepIndex: 0, ...data }, meta: { at: '2026-12-09T10:00:00.000Z' } });

  it('shows a running step the moment the script starts, labelled once its first line is in', () => {
    const started = callTimes([drafting({ callId: 'c1', toolName: 'kite__run_python' })]);
    const a = liveAnswer(message([{ type: 'step-start' }]), { streaming: true, times: started });
    expect(a.status).toBe('running');
    expect(statusLine(a)).toBe('Writing step 1…');
    expect(a.steps[0]).toMatchObject({ label: 'Write a script for this question', status: 'running', drafting: true });
    expect(a.sources).toHaveLength(0);

    const labelled = callTimes([drafting({ callId: 'c1', toolName: 'kite__run_python' }), drafting({ callId: 'c1', toolName: 'kite__run_python', preview: '# Check NVDA against your level' })]);
    const b = liveAnswer(message([{ type: 'step-start' }]), { streaming: true, times: labelled });
    expect(b.steps[0].label).toBe('Check NVDA against your level');
  });

  it('gives way to the real call, and ignores other turns and finished answers', () => {
    const times = callTimes([drafting({ callId: 'c1', toolName: 'kite__run_python', preview: '# Check NVDA' }), drafting({ callId: 'old', toolName: 'kite__run_python', turnId: 'turn_9' })]);
    const real = { type: 'dynamic-tool', toolCallId: 'c1', toolName: 'kite__run_python', state: 'input-available', input: { code: '# Check NVDA\nimport zapkite as z' } };
    const a = liveAnswer(message([{ type: 'step-start' }, real]), { streaming: true, times });
    expect(a.steps).toHaveLength(1);
    expect(a.steps[0].drafting).toBeUndefined();
    expect(statusLine(a)).toBe('Step 1 of 1…');
    expect(liveAnswer(message([{ type: 'step-start' }]), { streaming: false, times }).steps).toHaveLength(0);
  });

  it('labels a second script being written after a finished first one', () => {
    const done = { type: 'dynamic-tool', toolCallId: 'c1', toolName: 'kite__run_python', state: 'output-available', input: { code: '# One' }, output: 'exit_code=0 duration=5ms\n--- stdout ---\nok' };
    const times = callTimes([drafting({ callId: 'c2', toolName: 'kite__run_python', preview: '# Two' })]);
    const a = liveAnswer(message([{ type: 'step-start' }, done]), { streaming: true, times });
    expect(statusLine(a)).toBe('Writing step 2…'); // was "Writing the answer…"
    expect(a.steps.map((s) => s.label)).toEqual(['One', 'Two']);
  });
});
