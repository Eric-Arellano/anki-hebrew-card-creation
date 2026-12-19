import { fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { describe, expect, test } from 'vitest';
import { readStoredMedia } from './media.ts';

describe('readStoredMedia', () => {
  test('answers with the bytes Anki holds, as the type the name says', async () => {
    const { anki, calls } = fakeAnki({ retrieveMediaFile: () => btoa('jpeg bytes') });
    const blob = await readStoredMedia(anki, 'Dog.JPG');
    expect([await blob?.text(), blob?.type]).toEqual(['jpeg bytes', 'image/jpeg']);
    expect(calls).toEqual([{ action: 'retrieveMediaFile', params: { filename: 'Dog.JPG' } }]);
  });

  describe('when the media folder has no such file', () => {
    test('answers with nothing', async () => {
      const { anki } = fakeAnki({ retrieveMediaFile: () => false });
      expect(await readStoredMedia(anki, 'gone.mp3')).toBeUndefined();
    });
  });

  describe('when the file is not an image or recording the editor shows', () => {
    test.each([
      ['an SVG', 'drawing.svg'],
      ['an HTML file', 'page.html'],
      ['a name without an extension', 'jpg'],
      ['a path', '../collection.jpg'],
      ['a name the prototype holds', 'a.constructor'],
    ])('answers with nothing for %s, without asking Anki', async (_, filename) => {
      const { anki, calls } = fakeAnki({});
      expect(await readStoredMedia(anki, filename)).toBeUndefined();
      expect(calls).toEqual([]);
    });
  });
});
