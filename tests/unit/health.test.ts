import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const execute = vi.fn();
vi.mock('@/agent/lib/db/client', () => ({ db: () => ({ execute }) }));

async function load() {
  vi.resetModules();
  delete (globalThis as { __slashHealth?: unknown }).__slashHealth;
  return (await import('@/app/api/health/route')).GET;
}

function mcp(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe('GET /api/health', () => {
  beforeEach(() => {
    execute.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('200 when db and mcp are up', async () => {
    execute.mockResolvedValue({ rows: [] });
    vi.stubGlobal('fetch', mcp(200, { ok: true }));
    const res = await (await load())();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, db: 'ok', mcp: 'ok' });
  });

  it('503 naming the db when the query fails, without leaking the error', async () => {
    execute.mockRejectedValue(new Error('password authentication failed for user "eve_app"'));
    vi.stubGlobal('fetch', mcp(200, { ok: true }));
    const res = await (await load())();
    expect(res.status).toBe(503);
    const text = await res.text();
    expect(JSON.parse(text)).toMatchObject({ ok: false, db: 'down', mcp: 'ok' });
    expect(text).not.toContain('password');
  });

  it('503 naming the mcp on a 502 or a body without ok:true', async () => {
    execute.mockResolvedValue({ rows: [] });
    vi.stubGlobal('fetch', mcp(502, { error: 'bad gateway' }));
    let res = await (await load())();
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ db: 'ok', mcp: 'down' });

    vi.stubGlobal('fetch', mcp(200, { ok: false }));
    res = await (await load())();
    expect(await res.json()).toMatchObject({ mcp: 'down' });
  });

  it('a hung database counts as down after the timeout', async () => {
    vi.useFakeTimers();
    execute.mockReturnValue(new Promise(() => {}));
    vi.stubGlobal('fetch', mcp(200, { ok: true }));
    const pending = (await load())();
    await vi.advanceTimersByTimeAsync(5001);
    const res = await pending;
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ db: 'down', mcp: 'ok' });
  });

  it('caches the result for 10 s per instance', async () => {
    execute.mockResolvedValue({ rows: [] });
    const fetchMock = mcp(200, { ok: true });
    vi.stubGlobal('fetch', fetchMock);
    const GET = await load();
    await GET();
    await GET();
    expect(execute).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
