import { afterEach, describe, expect, test, vi } from 'vitest';
import { getJson, postJsonForReply, RouteError } from './http.ts';

// As in the add-on's window: `qt` is there from the start, and `pycmd` comes later.
function stubAnki(reply: { status: number; body: unknown }) {
  const pycmd = vi.fn((_message: string, onReply: (answer: typeof reply) => void) =>
    onReply(reply),
  );
  vi.stubGlobal('qt', {});
  return { pycmd, definePycmd: () => vi.stubGlobal('pycmd', pycmd) };
}

describe('a request made inside Anki', () => {
  afterEach(() => vi.useRealTimers());

  test('goes over the bridge as its method, path and body, and not to the network', async () => {
    const { pycmd, definePycmd } = stubAnki({ status: 200, body: { result: 6, error: null } });
    definePycmd();
    expect(await postJsonForReply('/api/anki/read', { action: 'version' })).toEqual({
      result: 6,
      error: null,
    });
    expect(JSON.parse(pycmd.mock.calls[0]?.[0] ?? '')).toEqual({
      method: 'POST',
      path: '/api/anki/read',
      body: '{"action":"version"}',
    });
  });

  test('rejects with the status and message the add-on refused with', async () => {
    stubAnki({ status: 404, body: { message: 'Not found' } }).definePycmd();
    await expect(getJson('/api/forvo/downloads')).rejects.toEqual(
      new RouteError({ message: 'Not found' }, 404),
    );
  });

  test('waits for Anki to define its bridge', async () => {
    vi.useFakeTimers();
    const { pycmd, definePycmd } = stubAnki({ status: 200, body: { kind: 'noKey' } });
    const answer = getJson('/api/claude/access');
    await vi.advanceTimersByTimeAsync(50);
    expect(pycmd).not.toHaveBeenCalled();
    definePycmd();
    await vi.advanceTimersByTimeAsync(50);
    expect(await answer).toEqual({ kind: 'noKey' });
  });
});
