// @vitest-environment jsdom

import { emptyCardDraft } from '@anki-hebrew/card/draft.ts';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fetchWordInProgress, keepWordInProgress, type WordInProgress } from './draft.ts';

/** The add-on, holding `kept` as `/api/draft` does, through JSON as the bridge carries it. */
function stubAddon({ kept = 'null' }: { kept?: string } = {}) {
  const addon = { kept, writes: 0 };
  vi.stubGlobal('qt', {});
  vi.stubGlobal('pycmd', (message: string, onReply: (reply: unknown) => void) => {
    const { method, body } = JSON.parse(message);
    if (method === 'GET') return onReply({ status: 200, body: JSON.parse(addon.kept) });
    addon.kept = body;
    addon.writes += 1;
    onReply({ status: 200, body: null });
  });
  return addon;
}

function dag(): WordInProgress {
  const draft = emptyCardDraft();
  draft.inputs.word = 'דָּג';
  return { note: undefined, draft, picked: undefined };
}

async function typingPauses() {
  await new Promise((resolve) => setTimeout(resolve, 350));
}

describe('keepWordInProgress', () => {
  test('has the add-on keep a word that fetchWordInProgress answers with, files included', async () => {
    const addon = stubAddon();
    const word = dag();
    const blob = new Blob([Uint8Array.of(0, 255, 128)], { type: 'image/jpeg' });
    word.draft.media.images.push({ kind: 'new', filename: 'paste-a.jpg', blob });
    keepWordInProgress(word);
    await vi.waitFor(() => expect(addon.writes).toBe(1));

    const fetched = await fetchWordInProgress();
    const [image] = fetched?.draft.media.images ?? [];
    if (image?.kind !== 'new') throw new Error('the image came back without its file');
    expect(image.blob.type).toBe('image/jpeg');
    expect(new Uint8Array(await image.blob.arrayBuffer())).toEqual(Uint8Array.of(0, 255, 128));
    // JSON leaves out what is `undefined`, which `toEqual` ignores.
    expect({ ...fetched?.draft, media: undefined }).toEqual({ ...word.draft, media: undefined });
  });

  test('writes only the last of the words that replace each other before a pause', async () => {
    const addon = stubAddon();
    keepWordInProgress(dag())();
    keepWordInProgress(dag());
    await typingPauses();
    expect(addon.writes).toBe(1);
  });

  test('drops the last word when there is none in progress', async () => {
    const addon = stubAddon({ kept: '{"version":"1","word":{}}' });
    keepWordInProgress(undefined);
    await vi.waitFor(() => expect(addon.kept).toBe('null'));
  });

  describe('outside Anki', () => {
    test('sends nothing', async () => {
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);
      keepWordInProgress(dag());
      await typingPauses();
      expect(await fetchWordInProgress()).toBeUndefined();
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});

describe('fetchWordInProgress', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  test('answers with none when the add-on keeps none', async () => {
    stubAddon();
    expect(await fetchWordInProgress()).toBeUndefined();
  });

  test('answers with none for a word another build kept', async () => {
    stubAddon({ kept: JSON.stringify({ version: 'older', word: dag() }) });
    expect(await fetchWordInProgress()).toBeUndefined();
  });

  test('answers with none when the add-on fails', async () => {
    vi.stubGlobal('qt', {});
    vi.stubGlobal('pycmd', (_: string, onReply: (reply: unknown) => void) =>
      onReply({ status: 500, body: { message: 'Internal Error' } }),
    );
    expect(await fetchWordInProgress()).toBeUndefined();
  });
});
