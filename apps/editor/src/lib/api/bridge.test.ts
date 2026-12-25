import { afterEach, describe, expect, test, vi } from 'vitest';
import { getBlob, getJson, postJsonForReply, RouteError } from './http.ts';
import { replyToPage, stubPycmd } from './testing/stub-pycmd.ts';

describe('a request made inside Anki', () => {
  afterEach(() => vi.useRealTimers());

  test('goes over the bridge as its method, path, headers and body, and not to the network', async () => {
    const pycmd = stubPycmd(() => ({ status: 200, headers: {}, body: { result: 6, error: null } }));
    expect(await postJsonForReply('/api/anki/read', { action: 'version' })).toEqual({
      result: 6,
      error: null,
    });
    expect(JSON.parse(pycmd.mock.calls[0]?.[0] ?? '')).toEqual({
      id: expect.any(String),
      method: 'POST',
      path: '/api/anki/read',
      headers: { 'content-type': 'application/json' },
      body: '{"action":"version"}',
    });
  });

  test('rejects with the status and message the add-on refused with', async () => {
    stubPycmd(() => ({ status: 404, headers: {}, body: { message: 'Not found' } }));
    await expect(getJson('/api/forvo/downloads')).rejects.toEqual(
      new RouteError({ message: 'Not found' }, 404),
    );
  });

  test("answers with a file's bytes and type", async () => {
    stubPycmd(() => ({
      status: 200,
      headers: { 'content-type': 'audio/mpeg' },
      base64: btoa('mp3 bytes'),
    }));
    const blob = await getBlob('/api/forvo/downloads/file?filename=a.mp3');
    expect({ type: blob.type, text: await blob.text() }).toEqual({
      type: 'audio/mpeg',
      text: 'mp3 bytes',
    });
  });

  test('gets its own answer when a later request is answered first', async () => {
    const pycmd = stubPycmd(() => undefined);
    const answers = Promise.all([getJson('/api/forvo/downloads'), getJson('/api/draft')]);
    await vi.waitFor(() => expect(pycmd).toHaveBeenCalledTimes(2));
    for (const [message] of pycmd.mock.calls.toReversed()) {
      const { id, path } = JSON.parse(message);
      replyToPage(id, { status: 200, headers: {}, body: path });
    }
    expect(await answers).toEqual(['/api/forvo/downloads', '/api/draft']);
  });

  test('waits for Anki to define its bridge', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('qt', {});
    const answer = getJson('/api/claude/access');
    await vi.advanceTimersByTimeAsync(50);
    stubPycmd(() => ({ status: 200, headers: {}, body: { kind: 'noKey' } }));
    await vi.advanceTimersByTimeAsync(50);
    expect(await answer).toEqual({ kind: 'noKey' });
  });
});
