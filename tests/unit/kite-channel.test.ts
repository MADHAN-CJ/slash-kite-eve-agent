import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ call: vi.fn() }));
vi.mock('@/agent/lib/mcp/call', () => ({ callKiteTool: mocks.call }));

import createWatcher from '@/agent/tools/kite__create_watcher';
import runPython from '@/agent/tools/kite__run_python';

type Executable = { execute: (input: unknown, ctx: unknown) => Promise<unknown> };
const ctx = { session: { id: 's1' } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.call.mockResolvedValue({ ok: true });
});

/**
 * The MCP requires a `channel` on every run_python / create_watcher call. This
 * app offers Kite only, so the tools pin it and the model never supplies it.
 */
describe('Kite tools pin the MCP data channel', () => {
  it('run_python always sends channel "kite"', async () => {
    await (runPython as unknown as Executable).execute({ code: 'print(1)' }, ctx);
    expect(mocks.call).toHaveBeenCalledWith(ctx, 'run_python', { code: 'print(1)', channel: 'kite' }, 80_000);
    await (runPython as unknown as Executable).execute({ code: 'print(1)', timeout_seconds: 30 }, ctx);
    expect(mocks.call.mock.calls[1][2]).toEqual({ code: 'print(1)', channel: 'kite', timeout_seconds: 30 });
  });

  it('create_watcher always sends channel "kite"', async () => {
    await (createWatcher as unknown as Executable).execute({ symbol: 'INFY', label: 'above 1600', script: 'print(1)', market: 'NSE' }, ctx);
    expect(mocks.call).toHaveBeenCalledWith(ctx, 'create_watcher', {
      symbol: 'INFY',
      label: 'above 1600',
      script: 'print(1)',
      channel: 'kite',
      market: 'NSE',
    });
  });

  it('does not let the model pick a channel', () => {
    for (const tool of [runPython, createWatcher]) {
      const shape = (tool as unknown as { inputSchema: { shape: Record<string, unknown> } }).inputSchema.shape;
      expect(Object.keys(shape)).not.toContain('channel');
    }
  });
});
