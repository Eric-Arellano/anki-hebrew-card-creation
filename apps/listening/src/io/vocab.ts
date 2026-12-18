import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { type AnkiClient, AnkiError, UNREACHABLE_MESSAGE } from '@anki-hebrew/anki/client.ts';
import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import { FIELDS, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import { searchByNoteType } from '@anki-hebrew/anki/search.ts';
import { z } from 'zod';

// A note counts as known once any of its cards has been studied.
const KNOWN_WORDS_QUERY = `${searchByNoteType(NOTE_TYPE)} -is:new`;

const snapshotSchema = z.object({ savedAt: z.iso.datetime(), knownWords: z.array(z.string()) });

export type DeckSnapshot = z.infer<typeof snapshotSchema>;

async function readKnownWords(anki: AnkiClient): Promise<string[]> {
  const noteIds = await anki('findNotes', { query: KNOWN_WORDS_QUERY });
  const notes = await anki('notesInfo', { notes: noteIds });
  return notes
    .map((note) => ankiFieldHtmlToText(note.fields[FIELDS.word.name]?.value ?? ''))
    .filter((word) => word !== '');
}

/**
 * The deck's known words, saved to `snapshotPath` on the way. While Anki is closed, the last
 * snapshot instead, with `fromSnapshot` set.
 */
export async function readDeck(
  anki: AnkiClient,
  snapshotPath: string,
  now = new Date(),
): Promise<DeckSnapshot & { fromSnapshot: boolean }> {
  try {
    const snapshot = { savedAt: now.toISOString(), knownWords: await readKnownWords(anki) };
    await mkdir(dirname(snapshotPath), { recursive: true });
    await writeFile(snapshotPath, `${JSON.stringify(snapshot, null, 2)}\n`);
    return { ...snapshot, fromSnapshot: false };
  } catch (error) {
    const ankiClosed = error instanceof AnkiError && error.message === UNREACHABLE_MESSAGE;
    if (!ankiClosed || !existsSync(snapshotPath)) throw error;
    const snapshot = snapshotSchema.parse(JSON.parse(await readFile(snapshotPath, 'utf8')));
    return { ...snapshot, fromSnapshot: true };
  }
}
