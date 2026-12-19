// Our `/api/anki/` endpoints: what each answers, and the browser's one way to call each.

import { DECK, FIELD_NAMES, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import { getJson, postJsonForReply } from '#lib/api/http.ts';

export type FieldDrift = { missingFromAnki: string[]; unexpectedInAnki: string[] };

type NoteTypeStatus =
  | { found: false }
  // In the note type's order, which the editor follows.
  | { found: true; liveFieldNames: string[]; drift: FieldDrift };

export type AnkiStatus =
  | { kind: 'error'; message: string }
  | {
      kind: 'connected';
      ankiConnectVersion: number;
      deckFound: boolean;
      noteType: NoteTypeStatus;
    };

// As plain text, for a reader choosing which note to open. `partOfSpeech` is as the note holds it,
// often blank in old notes.
export type ExistingNote = {
  noteId: number;
  word: string;
  wordPointed: string;
  partOfSpeech: string;
  // Line by line, as the card shows them.
  meanings: string[];
};

// Each note in one list only, the first that fits: its word, then its root, then containing the word.
export type ExistingNotes = {
  exactMatches: ExistingNote[];
  sameRootMatches: ExistingNote[];
  relatedMatches: ExistingNote[];
};

// Another word whose English is this one's, so the Production card needs a hint to say which word
// it wants. `sharedMeanings` are as this word writes them.
export type SameMeaningNote = {
  noteId: number;
  word: string;
  wordPointed: string;
  sharedMeanings: string[];
  productionContext: string;
};

/** A note as Anki holds it, with its fields keyed by Anki name. */
export type LoadedNote = { noteId: number; mod: number; fields: Record<string, string> };

export function fetchAnkiStatus(): Promise<AnkiStatus> {
  return getJson('/api/anki/status');
}

/** The note type's fields in Anki's order, or in `FIELD_NAMES`' order until Anki gives one. */
export function fieldOrder(status: AnkiStatus | undefined): readonly string[] {
  return status?.kind === 'connected' && status.noteType.found
    ? status.noteType.liveFieldNames
    : FIELD_NAMES;
}

// What stops a save to this Anki, in the learner's words, and in a developer's for Copy details.
export type AnkiProblem = { message: string; details?: string };

const MANAGE_NOTE_TYPES = 'Tools › Manage Note Types';

/** What stops a save to this Anki, or `undefined` when nothing does. */
export function ankiStatusProblem(status: AnkiStatus): AnkiProblem | undefined {
  if (status.kind === 'error') return { message: status.message };
  const otherwise = `Otherwise, import the ${DECK} starter deck into Anki.`;
  if (!status.deckFound) {
    return {
      message: `Anki has no deck named “${DECK}”. If you renamed that deck, rename it “${DECK}” again. ${otherwise}`,
    };
  }
  if (!status.noteType.found) {
    return {
      message: `Anki has no note type named “${NOTE_TYPE}”. If you renamed that note type, rename it “${NOTE_TYPE}” again in “${MANAGE_NOTE_TYPES}”. ${otherwise}`,
    };
  }
  return fieldsProblem(status.noteType.drift);
}

function fieldsProblem({ missingFromAnki, unexpectedInAnki }: FieldDrift): AnkiProblem | undefined {
  if (missingFromAnki.length === 0 && unexpectedInAnki.length === 0) return undefined;
  const noteType = `Anki's “${NOTE_TYPE}” note type`;
  const missing =
    missingFromAnki.length > 0 && `${noteType} has no ${fieldsNamed(missingFromAnki)}.`;
  const unexpected =
    unexpectedInAnki.length > 0 &&
    `${missing ? 'It also' : noteType} has ${unexpectedInAnki.length === 1 ? 'a ' : ''}${fieldsNamed(unexpectedInAnki)} that this app doesn't know.`;
  const mismatches = [
    missingFromAnki.length > 0 && `missing from Anki: ${missingFromAnki.join(', ')}`,
    unexpectedInAnki.length > 0 && `not in note-type.ts: ${unexpectedInAnki.join(', ')}`,
  ].filter(Boolean);
  return {
    message: [
      missing,
      unexpected,
      'If you renamed a field, rename it back in Anki.',
      `Choose “${MANAGE_NOTE_TYPES}”, select “${NOTE_TYPE}” and click “Fields”.`,
      'Otherwise, send the details to whoever set up the app for you.',
    ]
      .filter(Boolean)
      .join(' '),
    details: `packages/anki/src/note-type.ts and the ${NOTE_TYPE} note type disagree on fields (${mismatches.join('; ')})`,
  };
}

function fieldsNamed(names: readonly string[]): string {
  const list = new Intl.ListFormat('en', { type: 'conjunction' }).format(
    names.map((name) => `“${name}”`),
  );
  return `${names.length === 1 ? 'field' : 'fields'} named ${list}`;
}

/** The notes that hold any of `words`, or whose root is `root`, as `formatRoot` writes it. */
export function fetchExistingNotes(
  words: readonly string[],
  root: string | undefined,
): Promise<ExistingNotes> {
  const query = new URLSearchParams(words.map((word) => ['word', word]));
  if (root !== undefined) query.append('root', root);
  return getJson(`/api/anki/existing?${query}`);
}

/** The notes sharing any of `meanings`, except those for any of `words`. */
export function fetchSameMeaningNotes(
  meanings: readonly string[],
  words: readonly string[],
): Promise<SameMeaningNote[]> {
  const query = new URLSearchParams([
    ...meanings.map((meaning) => ['meaning', meaning]),
    ...words.map((word) => ['word', word]),
  ]);
  return getJson(`/api/anki/same-meaning?${query}`);
}

export function fetchNote(noteId: number): Promise<LoadedNote> {
  return getJson(`/api/anki/notes/${noteId}`);
}

/**
 * Writes `fields`, keyed by Anki field name, to the note as `held` loaded it, and answers with the
 * note as Anki now holds it. A `RouteError` with status 409 means it changed in Anki since.
 */
export function saveNote(held: LoadedNote, fields: Record<string, string>): Promise<LoadedNote> {
  return postJsonForReply(`/api/anki/notes/${held.noteId}`, { fields, mod: held.mod });
}

/**
 * Adds a note with `fields`, keyed by Anki field name, and answers with it as Anki holds it. A
 * `RouteError` with status 409 means Anki holds a note with the same `Word`, which only
 * `allowDuplicate` lets through.
 */
export function addNote(
  fields: Record<string, string>,
  { allowDuplicate }: { allowDuplicate: boolean },
): Promise<LoadedNote> {
  return postJsonForReply('/api/anki/notes', { fields, allowDuplicate });
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // The result is a data URL, and only what follows its comma is the bytes.
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Stores a file in Anki's media folder, and answers with the name Anki used, not the one asked. */
export async function storeMedia(filename: string, blob: Blob): Promise<string> {
  const stored = await postJsonForReply<{ filename: string }>('/api/anki/media', {
    filename,
    data: await toBase64(blob),
  });
  return stored.filename;
}

/** Where the browser reads a file already in Anki's media folder. */
export function storedMediaUrl(filename: string): string {
  return `/api/anki/media/${encodeURIComponent(filename)}`;
}
