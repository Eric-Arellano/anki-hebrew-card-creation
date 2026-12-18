import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { findForvoDownloads, readForvoDownload } from './forvo-downloads.ts';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'forvo-downloads-'));
});

afterEach(async () => {
  await rm(directory, { recursive: true });
});

async function download(...filenames: string[]) {
  await Promise.all(filenames.map((name) => writeFile(join(directory, name), `bytes of ${name}`)));
}

describe('findForvoDownloads', () => {
  test("lists the word's downloads in name order", async () => {
    await download(
      'pronunciation_he_דג (1).mp3',
      'pronunciation_he_דג.mp3',
      'pronunciation_he_דגל.mp3',
    );
    expect(await findForvoDownloads(directory, 'דג')).toEqual({
      kind: 'found',
      downloads: [
        { filename: 'pronunciation_he_דג (1).mp3', storeAs: 'pronunciation_he_דג.mp3' },
        { filename: 'pronunciation_he_דג.mp3', storeAs: 'pronunciation_he_דג.mp3' },
      ],
    });
  });

  describe('when the directory is missing', () => {
    test('says so, naming the setting', async () => {
      const missing = join(directory, 'missing');
      expect(await findForvoDownloads(missing, 'דג')).toEqual({
        kind: 'unreadable',
        message: `${missing} doesn't exist. Set FORVO_DOWNLOADS to where your browser saves downloads.`,
      });
    });
  });
});

describe('readForvoDownload', () => {
  test('reads a listed download', async () => {
    await download('pronunciation_he_דג.mp3');
    const file = await readForvoDownload(directory, 'pronunciation_he_דג.mp3');
    expect(file.kind === 'read' && Buffer.from(file.bytes).toString()).toBe(
      'bytes of pronunciation_he_דג.mp3',
    );
  });

  test.each([
    ['a file that is not a download', 'notes.txt'],
    ['a path out of the directory', '../pronunciation_he_דג.mp3'],
    ['a download that is not there', 'pronunciation_he_דגל.mp3'],
  ])('refuses %s', async (_, filename) => {
    await download('notes.txt');
    expect(await readForvoDownload(directory, filename)).toEqual({ kind: 'not-listed' });
  });
});
