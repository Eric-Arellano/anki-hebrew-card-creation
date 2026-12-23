import type { NoteInfo } from '@anki-hebrew/anki/client.ts';
import { FIELD_NAMES, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import contract from '@anki-hebrew/tests/contract/page-writes.json' with { type: 'json' };
import { describe, expect, test, vi } from 'vitest';
import { answerApi } from './api.ts';
import type { Settings } from './settings.ts';

type Fields = Record<string, string>;

type Write =
  | { action: 'addNote'; params: { note: { fields: Fields } } }
  | { action: 'updateNoteFields'; params: { note: { id: number; fields: Fields } } }
  | { action: 'storeMediaFile'; params: { filename: string } };

type AnkiRequest =
  | Write
  | { action: 'findNotes'; params: { query: string } }
  | { action: 'notesInfo'; params: { notes: number[] } };

type ContractCase = {
  name: string;
  request: { method: string; path: string; body: unknown };
  expectedWrite?: Write;
  ankiRefusal?: string;
  expectedAnswer: { status: number; body?: unknown };
};

const HOST = '127.0.0.1:3000';
const SETTINGS: Settings = {
  ankiUrl: 'http://127.0.0.1:8765',
  claude: { apiKey: undefined, baseURL: undefined },
  dictionaryDirectory: '/nonexistent',
  forvoDirectory: '/nonexistent',
};

function withFields(note: NoteInfo, fields: Fields): NoteInfo {
  const written = Object.entries(fields).map(([name, value]) => [
    name,
    { value, order: FIELD_NAMES.indexOf(name) },
  ]);
  return { ...note, mod: note.mod + 1, fields: { ...note.fields, ...Object.fromEntries(written) } };
}

const blankNote = withFields(
  { noteId: 1, modelName: NOTE_TYPE, mod: 0, fields: {} },
  Object.fromEntries(FIELD_NAMES.map((name) => [name, ''])),
);

/** An AnkiConnect holding כלב, which answers the case's write as the case says Anki does. */
function ankiConnectFor({ ankiRefusal, expectedAnswer }: ContractCase) {
  const kelev = noteInfo('כלב');
  const notes = new Map([[kelev.noteId, kelev]]);
  const writes: Write[] = [];

  function write(request: Write): unknown {
    switch (request.action) {
      case 'addNote':
        notes.set(blankNote.noteId, withFields(blankNote, request.params.note.fields));
        return blankNote.noteId;
      case 'updateNoteFields': {
        const { id, fields } = request.params.note;
        notes.set(id, withFields(notes.get(id) as NoteInfo, fields));
        return null;
      }
      case 'storeMediaFile':
        return (expectedAnswer.body as { filename: string }).filename;
    }
  }

  function answer(request: AnkiRequest): { result: unknown; error: string | null } {
    if (request.action === 'findNotes') {
      const noteId = Number(request.params.query.match(/ nid:(\d+)$/)?.[1]);
      return { result: notes.has(noteId) ? [noteId] : [], error: null };
    }
    if (request.action === 'notesInfo') {
      return { result: request.params.notes.map((noteId) => notes.get(noteId)), error: null };
    }
    writes.push({ action: request.action, params: request.params } as Write);
    if (ankiRefusal !== undefined) return { result: null, error: ankiRefusal };
    return { result: write(request), error: null };
  }

  return { notes, writes, answer };
}

function asThePageLoadsIt(note: NoteInfo | undefined) {
  if (note === undefined) return undefined;
  const { noteId, mod, fields } = note;
  const values = Object.entries(fields).map(([name, { value }]) => [name, value]);
  return { noteId, mod, fields: Object.fromEntries(values) };
}

describe('answerApi, by the contract for writes it shares with the add-on', () => {
  test.each(contract.cases as ContractCase[])('$name', async (contractCase) => {
    const { request, expectedWrite, expectedAnswer } = contractCase;
    const { notes, writes, answer } = ankiConnectFor(contractCase);
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) =>
      Response.json(answer(JSON.parse(String(init.body)))),
    );

    const response = await answerApi(
      SETTINGS,
      new Request(`http://${HOST}${request.path}`, {
        method: request.method,
        headers: { host: HOST, origin: `http://${HOST}`, 'content-type': 'application/json' },
        body: JSON.stringify(request.body),
      }),
    );

    // SvelteKit's `error()` repeats the status in the body, which the page never reads.
    const { status: _, ...body } = await response.json();
    expect(writes).toEqual(expectedWrite === undefined ? [] : [expectedWrite]);
    expect({ status: response.status, body }).toEqual({
      status: expectedAnswer.status,
      body: expectedAnswer.body ?? asThePageLoadsIt(notes.get(body.noteId)),
    });
  });
});
