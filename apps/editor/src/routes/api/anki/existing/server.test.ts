import { closedAnki, closedAnkiMessage, fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { isHttpError } from '@sveltejs/kit';
import { describe, expect, test } from 'vitest';
import { _findExisting } from './+server.ts';

function existingUrl(query: string) {
  return new URL(`http://127.0.0.1:5173/api/anki/existing${query}`);
}

describe('_findExisting', () => {
  test('answers with the matches for the word', async () => {
    const dagNotes = [noteInfo('דג')];
    const { anki } = fakeAnki({
      findNotes: () => dagNotes.map((note) => note.noteId),
      notesInfo: () => dagNotes,
    });
    const response = await _findExisting(anki, existingUrl(`?word=${encodeURIComponent('דג')}`));
    expect(await response.json()).toEqual({
      exactMatches: [
        {
          noteId: 1751714182456,
          word: 'דג',
          wordPointed: 'דָּג',
          partOfSpeech: '',
          meanings: ['fish'],
        },
      ],
      sameRootMatches: [],
      relatedMatches: [],
    });
  });

  describe('with several words', () => {
    test('searches for each', async () => {
      const { anki, calls } = fakeAnki({ findNotes: () => [] });
      await _findExisting(anki, existingUrl(`?word=${encodeURIComponent('לדבר')}&word=x`));
      expect(calls[0]?.params).toEqual({
        query: '"note:Hebrew" ("Word:*לדבר*" OR "Word:*x*")',
      });
    });
  });

  describe('with a root', () => {
    test('searches for it as the deck writes it', async () => {
      const { anki, calls } = fakeAnki({ findNotes: () => [] });
      await _findExisting(anki, existingUrl(`?word=x&root=${encodeURIComponent('ד.ב.ר')}`));
      expect(calls[1]?.params).toEqual({ query: '"note:Hebrew" "Root:ד־ב־ר"' });
    });

    test('answers 400 for one that is not a root, without calling Anki', async () => {
      const { anki, calls } = fakeAnki({});
      await expect(
        _findExisting(anki, existingUrl(`?word=x&root=${encodeURIComponent('דִּבֵּר')}`)),
      ).rejects.toSatisfy((error) => isHttpError(error, 400));
      expect(calls).toEqual([]);
    });
  });

  describe('without a word', () => {
    test('answers 400 without calling Anki', async () => {
      const { anki, calls } = fakeAnki({});
      await expect(_findExisting(anki, existingUrl(''))).rejects.toSatisfy((error) =>
        isHttpError(error, 400),
      );
      expect(calls).toEqual([]);
    });
  });

  describe('when Anki is closed', () => {
    test('answers 502 with the reason', async () => {
      await expect(_findExisting(closedAnki, existingUrl('?word=x'))).rejects.toSatisfy(
        (error) => isHttpError(error, 502) && error.body.message === closedAnkiMessage,
      );
    });
  });
});
