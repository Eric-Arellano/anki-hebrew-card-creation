// Our `/api/anki/` endpoints: what each answers, and the browser's one way to call each.

import { AnkiError, createAnkiReadClient } from '@anki-hebrew/anki/client.ts';
import type { NewAttachment } from '@anki-hebrew/card/attachments.ts';
import { errorMessage, postJsonForReply, RouteError } from '#lib/api/http.ts';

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

/** A note as Anki holds it, with its fields keyed by Anki name. */
export type LoadedNote = { noteId: number; mod: number; fields: Record<string, string> };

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

// Answers with the name Anki used, not the one asked.
async function storeMedia(filename: string, blob: Blob): Promise<string> {
  const stored = await postJsonForReply<{ filename: string }>('/api/anki/media', {
    filename,
    data: await toBase64(blob),
  });
  return stored.filename;
}

/**
 * Stores each file in Anki's media folder, and answers with the name Anki used for each name
 * requested. Storing one twice is harmless, since the same bytes keep the same name.
 */
export async function storeAttachments(
  attachments: readonly NewAttachment[],
): Promise<ReadonlyMap<string, string>> {
  const stored: [requested: string, used: string][] = [];
  try {
    // One at a time, because each body can be megabytes and AnkiConnect handles one request at a
    // time.
    for (const { filename, blob } of attachments) {
      stored.push([filename, await storeMedia(filename, blob)]);
    }
  } catch (error) {
    throw new Error(
      `Not saved, because Anki couldn't store the images or audio. ${errorMessage(error)}`,
    );
  }
  return new Map(stored);
}
