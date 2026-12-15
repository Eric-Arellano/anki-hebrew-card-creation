import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { LoadedNote } from '#lib/api/anki.ts';

/** The fixture note whose `Word` is `word`, as `GET /api/anki/notes/[noteId]` answers with it. */
export function loadedNote(word: string): LoadedNote {
  const note = noteInfo(word);
  return {
    noteId: note.noteId,
    mod: note.mod,
    fields: Object.fromEntries(
      Object.entries(note.fields).map(([name, { value }]) => [name, value]),
    ),
  };
}

/** Each field of the fixture note whose `Word` is `word`, by Anki name, as Anki holds it. */
export function realNote(word: string): Record<string, string> {
  return loadedNote(word).fields;
}
