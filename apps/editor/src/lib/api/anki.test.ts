// @vitest-environment jsdom

import { AnkiError, AnkiRefusal, UNREACHABLE_MESSAGE } from '@anki-hebrew/anki/client.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test, vi } from 'vitest';
import { RouteError } from '#lib/api/http.ts';
import { readOnlyAnki, storeAttachments } from './anki.ts';

function stubFetchReplyingWith(body: unknown, status = 200) {
  const fetch = vi.fn(async (_path: string, _init?: RequestInit) =>
    Response.json(body, { status }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('readOnlyAnki', () => {
  test('posts the action and params to the pass-through, and returns the result', async () => {
    const fetch = stubFetchReplyingWith({ result: fieldNames, error: null });
    expect(await readOnlyAnki('modelFieldNames', { modelName: 'Hebrew' })).toEqual(fieldNames);
    expect(fetch).toHaveBeenCalledOnce();
    const [path, init] = fetch.mock.calls[0] ?? [];
    expect(path).toBe('/api/anki/read');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      action: 'modelFieldNames',
      params: { modelName: 'Hebrew' },
    });
  });

  describe('when Anki refuses', () => {
    test('rejects with what Anki said', async () => {
      stubFetchReplyingWith({ result: null, error: 'model was not found: Hebrew 2' });
      await expect(readOnlyAnki('modelFieldNames', { modelName: 'Hebrew 2' })).rejects.toThrow(
        new AnkiRefusal('modelFieldNames', 'model was not found: Hebrew 2'),
      );
    });
  });

  describe("when the pass-through can't reach Anki", () => {
    test('rejects with the reason the pass-through gave, as an Anki failure', async () => {
      stubFetchReplyingWith({ message: UNREACHABLE_MESSAGE }, 502);
      await expect(readOnlyAnki('version')).rejects.toThrow(new AnkiError(UNREACHABLE_MESSAGE));
    });
  });

  describe('when the pass-through refuses the request', () => {
    test("rejects with the route's refusal, not as an Anki failure", async () => {
      stubFetchReplyingWith({ message: 'The body must be { action, params }' }, 400);
      const refusal = readOnlyAnki('version');
      await expect(refusal).rejects.toThrow(
        new RouteError({ message: 'The body must be { action, params }' }, 400),
      );
      await expect(refusal).rejects.not.toBeInstanceOf(AnkiError);
    });
  });

  describe('when the action is a write', () => {
    test('rejects without sending anything', async () => {
      const fetch = stubFetchReplyingWith({ result: 1, error: null });
      await expect(
        // @ts-expect-error The types refuse it too.
        readOnlyAnki('updateNoteFields', { note: { id: 1, fields: {} } }),
      ).rejects.toThrow(new AnkiError('AnkiConnect action not allowed: updateNoteFields'));
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});

describe('storeAttachments', () => {
  const attachments = ['paste-1.jpg', 'paste-2.jpg'].map((filename) => ({
    kind: 'new' as const,
    filename,
    blob: new Blob([filename]),
  }));

  test('stores one file at a time, and gives the name Anki used for each', async () => {
    let storing = 0;
    const bodies: unknown[] = [];
    vi.stubGlobal('fetch', async (_path: string, init: RequestInit) => {
      expect(++storing).toBe(1);
      const body = JSON.parse(String(init.body));
      bodies.push(body);
      await new Promise((resolve) => setTimeout(resolve));
      storing--;
      return Response.json({ filename: `stored-${body.filename}` });
    });
    expect(await storeAttachments(attachments)).toEqual(
      new Map([
        ['paste-1.jpg', 'stored-paste-1.jpg'],
        ['paste-2.jpg', 'stored-paste-2.jpg'],
      ]),
    );
    expect(bodies).toEqual([
      { filename: 'paste-1.jpg', data: btoa('paste-1.jpg') },
      { filename: 'paste-2.jpg', data: btoa('paste-2.jpg') },
    ]);
  });

  describe('when Anki refuses a file', () => {
    test('rejects, saying nothing was saved, without trying the rest', async () => {
      const fetch = stubFetchReplyingWith({ message: 'collection is not available' }, 502);
      await expect(storeAttachments(attachments)).rejects.toThrow(
        "Not saved, because Anki couldn't store the images or audio. collection is not available",
      );
      expect(fetch).toHaveBeenCalledOnce();
    });
  });
});
