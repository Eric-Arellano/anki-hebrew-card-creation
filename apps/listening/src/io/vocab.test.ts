import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AnkiRefusal } from '@anki-hebrew/anki/client.ts';
import { ankiWithNotes, closedAnki, fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { readDeck } from './vocab.ts';

let directory: string;
let snapshotPath: string;
const now = new Date('2026-12-18T09:00:00.000Z');

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'listening-vocab-'));
  snapshotPath = join(directory, 'listening', 'deck.json');
});

afterEach(() => {
  rmSync(directory, { recursive: true });
});

describe('readDeck', () => {
  describe('when Anki is open', () => {
    test('reads the Word of each studied note, and saves them', async () => {
      const { anki, calls } = ankiWithNotes([noteInfo('ללכת'), noteInfo('כלב')]);

      const deck = await readDeck(anki, snapshotPath, now);

      expect(deck).toEqual({
        savedAt: '2026-12-18T09:00:00.000Z',
        knownWords: ['ללכת', 'כלב'],
        fromSnapshot: false,
      });
      expect(calls[0]).toEqual({ action: 'findNotes', params: { query: '"note:Hebrew" -is:new' } });
      expect(JSON.parse(readFileSync(snapshotPath, 'utf8'))).toEqual({
        savedAt: '2026-12-18T09:00:00.000Z',
        knownWords: ['ללכת', 'כלב'],
      });
    });
  });

  describe('when Anki is closed', () => {
    test('reads the last snapshot', async () => {
      await readDeck(ankiWithNotes([noteInfo('כלב')]).anki, snapshotPath, now);

      expect(await readDeck(closedAnki, snapshotPath)).toEqual({
        savedAt: '2026-12-18T09:00:00.000Z',
        knownWords: ['כלב'],
        fromSnapshot: true,
      });
    });

    test('fails without a snapshot', async () => {
      await expect(readDeck(closedAnki, snapshotPath)).rejects.toThrow("Anki isn't answering");
    });
  });

  test('fails when Anki refuses, though a snapshot exists', async () => {
    await readDeck(ankiWithNotes([noteInfo('כלב')]).anki, snapshotPath, now);
    const { anki } = fakeAnki({
      findNotes: () => {
        throw new AnkiRefusal('findNotes', 'collection is not available');
      },
    });

    await expect(readDeck(anki, snapshotPath)).rejects.toThrow(AnkiRefusal);
  });
});
