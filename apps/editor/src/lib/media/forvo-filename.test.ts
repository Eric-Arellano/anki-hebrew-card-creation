import { describe, expect, test } from 'vitest';
import { forvoDownloadOf } from './forvo-filename.ts';

describe('forvoDownloadOf', () => {
  test('stores a download under its own name', () => {
    expect(forvoDownloadOf('pronunciation_he_דג.mp3', 'דג')).toEqual({
      filename: 'pronunciation_he_דג.mp3',
      storeAs: 'pronunciation_he_דג.mp3',
    });
  });

  test("stores a browser's second copy without its suffix", () => {
    expect(forvoDownloadOf('pronunciation_he_דג (1).mp3', 'דג')).toEqual({
      filename: 'pronunciation_he_דג (1).mp3',
      storeAs: 'pronunciation_he_דג.mp3',
    });
  });

  test('reads an underscore as a space', () => {
    expect(forvoDownloadOf('pronunciation_he_בית_ספר.mp3', 'בית ספר')?.storeAs).toBe(
      'pronunciation_he_בית_ספר.mp3',
    );
  });

  test('matches a pointed name to the word as typed', () => {
    expect(forvoDownloadOf('pronunciation_he_מָלוֹן.mp3', 'מלון')?.storeAs).toBe(
      'pronunciation_he_מָלוֹן.mp3',
    );
  });

  test('matches a decomposed name', () => {
    const decomposed = 'pronunciation_he_מָלוֹן.mp3'.normalize('NFD');
    expect(forvoDownloadOf(decomposed, 'מָלוֹן')?.filename).toBe(decomposed);
  });

  test.each([
    ['another word', 'pronunciation_he_דגל.mp3'],
    ['a download in progress', 'pronunciation_he_דג.mp3.crdownload'],
    ['another language', 'pronunciation_en_דג.mp3'],
    ['another file', 'דג.mp3'],
  ])('ignores %s', (_, filename) => {
    expect(forvoDownloadOf(filename, 'דג')).toBeUndefined();
  });
});
