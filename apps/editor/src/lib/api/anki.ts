// Our `/api/anki/` endpoints: what each answers, and the browser's one way to call each.

import { AnkiError, createAnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { getJson, postJsonForReply, RouteError } from '#lib/api/http.ts';

/** Anki's read actions, by name, through our pass-through. */
export const readOnlyAnki = createAnkiReadClient(async (action, params) => {
  try {
    return await postJsonForReply('/api/anki/read', { action, params });
  } catch (cause) {
    // A 502 is the route saying why it couldn't reach Anki, which the learner reads as Anki
    // failing. Any other refusal is this app's bug, and stays a `RouteError`.
    if (cause instanceof RouteError && cause.status === 502) {
      throw new AnkiError(cause.message, { cause });
    }
    throw cause;
  }
});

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
