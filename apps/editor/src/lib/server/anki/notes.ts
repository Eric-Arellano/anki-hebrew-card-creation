import type { AnkiClient } from '@anki-hebrew/anki/client.ts';
import { FIELD_NAMES } from '@anki-hebrew/anki/note-type.ts';
import { error } from '@sveltejs/kit';
import { MISSING_NOTE_MESSAGE, readNote } from '#lib/anki/notes.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import { withAnkiErrorsAs502 } from '#lib/server/route-errors.ts';

/** The note `readNote` finds, else a 404, or a 502 when Anki fails. */
export async function readNoteOr404(anki: AnkiClient, noteId: number): Promise<LoadedNote> {
  const note = await withAnkiErrorsAs502(() => readNote(anki, noteId));
  if (note === undefined) error(404, MISSING_NOTE_MESSAGE);
  return note;
}

/** A 400 when `fields` names a field the note type doesn't have. */
export function refuseUnknownFields(fields: Record<string, string>): void {
  const unknownFieldNames = Object.keys(fields).filter((name) => !FIELD_NAMES.includes(name));
  if (unknownFieldNames.length > 0) error(400, `Unknown fields: ${unknownFieldNames.join(', ')}`);
}
