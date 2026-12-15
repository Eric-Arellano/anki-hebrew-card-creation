import type { AnkiClient, NoteInfo } from '@anki-hebrew/anki/client.ts';
import { ankiFieldHtmlToText } from '@anki-hebrew/anki/html.ts';
import { FIELD_NAMES, type Field, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import { searchByNoteIds, searchByNoteType } from '@anki-hebrew/anki/search.ts';
import { error } from '@sveltejs/kit';
import type { LoadedNote } from '#lib/api/anki.ts';
import { withAnkiErrorsAs502 } from '#lib/server/route-errors.ts';

/** A field of `note` as Anki stores it, blank when the note lacks it. */
export function fieldHtml(note: NoteInfo, field: Field): string {
  return note.fields[field.name]?.value ?? '';
}

/** A field of `note` as plain text, blank when the note lacks it. */
export function fieldText(note: NoteInfo, field: Field): string {
  return ankiFieldHtmlToText(fieldHtml(note, field));
}

/** The note of our note type with `noteId`, or `undefined` when Anki has none. */
export async function readNote(anki: AnkiClient, noteId: number): Promise<LoadedNote | undefined> {
  // `notesInfo` answers `[{}]` for a missing note, which its schema refuses as a reply Anki
  // shouldn't send. Finding the note first tells a missing note from a broken reply, and keeps
  // out a note of another type, whose fields the editor can't read.
  const query = `${searchByNoteType(NOTE_TYPE)} ${searchByNoteIds([noteId])}`;
  if (!(await anki('findNotes', { query })).includes(noteId)) return undefined;

  const [note] = await anki('notesInfo', { notes: [noteId] });
  if (note === undefined) return undefined;
  return {
    noteId: note.noteId,
    mod: note.mod,
    fields: Object.fromEntries(
      Object.entries(note.fields).map(([name, { value }]) => [name, value]),
    ),
  };
}

/** The note `readNote` finds, else a 404, or a 502 when Anki fails. */
export async function readNoteOr404(anki: AnkiClient, noteId: number): Promise<LoadedNote> {
  const note = await withAnkiErrorsAs502(() => readNote(anki, noteId));
  if (note === undefined) error(404, `Anki has no Hebrew note ${noteId}. Was it deleted?`);
  return note;
}

/** A 400 when `fields` names a field the note type doesn't have. */
export function refuseUnknownFields(fields: Record<string, string>): void {
  const unknownFieldNames = Object.keys(fields).filter((name) => !FIELD_NAMES.includes(name));
  if (unknownFieldNames.length > 0) error(400, `Unknown fields: ${unknownFieldNames.join(', ')}`);
}
