import { UNREACHABLE_MESSAGE } from '@anki-hebrew/anki/client.ts';
import contract from '@anki-hebrew/tests/contract/claude-pass-through.json' with { type: 'json' };
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { describe, expect, test, vi } from 'vitest';
import { answerApi } from './api.ts';
import type { Settings } from './settings.ts';

const HOST = '127.0.0.1:3000';
const NOWHERE = '/nonexistent';
const SETTINGS: Settings = {
  ankiUrl: 'http://127.0.0.1:8765',
  claude: { apiKey: 'sk-ant-real-key', baseURL: undefined },
  dictionaryDirectory: NOWHERE,
  forvoDirectory: NOWHERE,
};

function get(path: string, headers: Record<string, string> = {}) {
  return new Request(`http://${HOST}${path}`, { headers: { host: HOST, ...headers } });
}

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://${HOST}${path}`, {
    method: 'POST',
    headers: {
      host: HOST,
      origin: `http://${HOST}`,
      'content-type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

function stubFetch(answer: () => Response) {
  const fetch = vi.fn<typeof globalThis.fetch>(async () => answer());
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('answerApi', () => {
  test('answers a read from Anki', async () => {
    const fetch = stubFetch(() => Response.json({ result: 6, error: null }));
    const response = await answerApi(SETTINGS, post('/api/anki/read', { action: 'version' }));
    expect(await response.json()).toEqual({ result: 6, error: null });
    expect(fetch.mock.calls[0]?.[0]).toBe(SETTINGS.ankiUrl);
  });

  test('says whether Claude is on, without the key', async () => {
    const response = await answerApi(SETTINGS, get('/api/claude/access'));
    expect(await response.json()).toEqual({ kind: 'ready' });
    const off = { ...SETTINGS, claude: { apiKey: undefined, baseURL: undefined } };
    expect(await (await answerApi(off, get('/api/claude/access'))).json()).toEqual({
      kind: 'noKey',
    });
  });

  test('passes a request to Claude on', async () => {
    const fetch = stubFetch(() => Response.json(suggestSefer));
    const response = await answerApi(
      SETTINGS,
      post('/api/claude/v1/messages', contract.request.body, contract.request.headers),
    );
    expect(await response.json()).toEqual(suggestSefer);
    expect(fetch.mock.calls[0]?.[0]).toBe('https://api.anthropic.com/v1/messages');
  });

  // Each refusal is one that only the route named would give, before it reaches Anki or the disk.
  test.each([
    ['/api/anki/notes', 'The body must hold fields'],
    ['/api/anki/notes/12', 'and the mod the note loaded with'],
    ['/api/anki/notes/abc', 'The note id must be a number'],
    ['/api/anki/media', 'filename must be a .jpg or .mp3'],
    ['/api/dictionary/entries', 'The body must be { lookupKeys }'],
  ])('has the route at %s answer', async (path, message) => {
    const response = await answerApi(SETTINGS, post(path, {}));
    expect(response.status).toBe(400);
    expect((await response.json()).message).toContain(message);
  });

  test.each([
    ['/api/forvo/downloads', 'word is required'],
    ['/api/forvo/downloads/file', 'filename is required'],
  ])('has the route at %s answer', async (path, message) => {
    const response = await answerApi(SETTINGS, get(path));
    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(message);
  });

  test("answers an error with its status, message and details, as the page's `RouteError` reads", async () => {
    const response = await answerApi(
      SETTINGS,
      post('/api/dictionary/entries', { lookupKeys: ['ספר'] }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      message:
        "This app can't look words up in Wiktionary yet. Send the details to whoever set up the app for you.",
      details: "There's no dictionary index yet. Run pnpm build-index.",
    });
  });

  test('answers 502 when Anki is closed', async () => {
    stubFetch(() => {
      throw new TypeError('fetch failed');
    });
    const response = await answerApi(SETTINGS, post('/api/anki/read', { action: 'version' }));
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ message: UNREACHABLE_MESSAGE });
  });

  test('answers 500 to a bug, and says it only in the log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    // A folder's path that no file system takes.
    const broken = { ...SETTINGS, forvoDirectory: '\0' };
    const response = await answerApi(broken, get('/api/forvo/downloads?word=a'));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ message: 'Internal Error' });
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  test.each([
    get('/api/anki/notes'),
    get('/api/nothing'),
    post('/api/claude/access', {}),
    post('/api/anki/notes/12/more', {}),
  ])('answers 404 to a request the page never makes', async (request) => {
    expect((await answerApi(SETTINGS, request)).status).toBe(404);
  });

  describe('when another site may have sent the request', () => {
    test.each([
      ['Host must be 127.0.0.1 or localhost', get('/api/claude/access', { host: 'evil.example' })],
      [
        'Origin must be this server',
        post('/api/anki/read', { action: 'version' }, { origin: 'http://evil.example' }),
      ],
    ])('answers 403, that %s, before any route does', async (reason, request) => {
      const fetch = stubFetch(() => Response.json({ result: 6, error: null }));
      const response = await answerApi(SETTINGS, request);
      expect(response.status).toBe(403);
      expect(await response.text()).toBe(reason);
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});
