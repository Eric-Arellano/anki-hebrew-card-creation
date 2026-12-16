import { noteInfo, realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { LoadedNote } from '#lib/api/anki.ts';

/** The fixture note whose `Word` is `word`, as `GET /api/anki/notes/[noteId]` answers with it. */
export function loadedNote(word: string): LoadedNote {
  const { noteId, mod } = noteInfo(word);
  return { noteId, mod, fields: realNote(word) };
}
