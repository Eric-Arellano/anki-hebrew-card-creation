import { describe, expect, test, vi } from 'vitest';
import { fetchForvoDownloads } from './forvo.ts';

describe('fetchForvoDownloads', () => {
  test("picks the word's downloads out of every Forvo download", async () => {
    const filenames = [
      'pronunciation_he_דג (1).mp3',
      'pronunciation_he_דג.mp3',
      'pronunciation_he_דגל.mp3',
    ];
    vi.stubGlobal('fetch', async () => Response.json({ kind: 'listed', filenames }));
    expect(await fetchForvoDownloads('דג')).toEqual({
      kind: 'found',
      downloads: [
        { filename: 'pronunciation_he_דג (1).mp3', storeAs: 'pronunciation_he_דג.mp3' },
        { filename: 'pronunciation_he_דג.mp3', storeAs: 'pronunciation_he_דג.mp3' },
      ],
    });
  });

  test('says why Downloads could not be read', async () => {
    const unreadable = { kind: 'unreadable', message: 'No access.' };
    vi.stubGlobal('fetch', async () => Response.json(unreadable));
    expect(await fetchForvoDownloads('דג')).toEqual(unreadable);
  });
});
