import type { NoteInfo, ReadAction } from '@anki-hebrew/anki/client.ts';
import { FIELD_NAMES, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';
import { closedAnkiMessage, type FakeActionHandlers } from '@anki-hebrew/anki/testing/fake-anki.ts';
import type {
  Suggestions,
  SuggestRequest,
  VerbMeaningSuggestions,
  VerbMeaningsRequest,
} from '@anki-hebrew/card/ai/requests.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import { AiError, type ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import type { DictionaryCandidate, DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { vi } from 'vitest';
import { askForNoteCheck, askForSuggestions, askForVerbMeanings } from '#lib/ai/ask.ts';
import type { CheckRequest, NoteCheck } from '#lib/ai/check.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import type { ForvoListing } from '#lib/api/forvo.ts';
import type { RouteError } from '#lib/api/http.ts';
import { loadedNote } from '#tests/real-notes.ts';
import CardEditor from './CardEditor.svelte';

// Each test says what a lookup answers, rather than which rows the index holds, since a test's entry
// may be one the fixture index lacks. `lookUp`'s own tests read the index.
vi.mock('@anki-hebrew/dictionary/lookup.ts', () => ({ lookUp: vi.fn() }));

// Each test says what Claude's answer comes to, or throws. `ask.ts`'s own tests ask through the
// pass-through.
vi.mock('#lib/ai/ask.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#lib/ai/ask.ts')>()),
  askForSuggestions: vi.fn(),
  askForVerbMeanings: vi.fn(),
  askForNoteCheck: vi.fn(),
}));

// An Anki with the deck and the note type, its fields as `note-type.ts` has them.
const ankiWithDeckAndNoteType: FakeActionHandlers = {
  version: () => 6,
  deckNames: () => ['Default', 'Hebrew'],
  modelNames: () => ['Basic', 'Hebrew'],
  modelFieldNames: () => fieldNames,
};

/**
 * כלב with the part of speech and pointed answer the fixture predates filled in, as the app saves
 * it, and `fields` over it.
 */
export function kelevNote(fields: Record<string, string> = {}): LoadedNote {
  const note = loadedNote('כלב');
  return {
    ...note,
    fields: {
      ...note.fields,
      'Part of speech': 'noun',
      'Answer pointed': 'כֶּלֶב טוֹב',
      ...fields,
    },
  };
}

// As the lookup answers for the fixture dictionary.
export const kelevEntry: DictionaryCandidate = {
  id: 1,
  title: 'כלב',
  pointed: 'כֶּלֶב',
  wiktionaryPartOfSpeech: 'noun',
  definitions: ['dog', '(derogatory) scoundrel, bitch'],
  roots: [],
  alternatives: [],
  partOfSpeech: 'noun',
  noun: {
    gender: { gender: 'm', pluralOnly: false },
    plurals: ['כְּלָבִים'],
    feminineSingulars: ['כַּלְבָּה'],
    femininePlurals: ['כְּלָבוֹת'],
  },
};

// As the lookup answers for אמר from the fixture dictionary.
export const amarEntry: Extract<DictionaryCandidate, { partOfSpeech: 'verb' }> = {
  id: 14,
  title: 'אמר',
  pointed: 'אָמַר',
  wiktionaryPartOfSpeech: 'verb',
  definitions: ['to say, tell', 'to intend', 'to mean'],
  roots: ['א־מ־ר'],
  alternatives: [],
  partOfSpeech: 'verb',
  verb: {
    binyan: "pa'al",
    infinitives: [
      { pointed: 'לוֹמַר', unpointed: 'לומר' },
      { pointed: 'לֵאמֹר', unpointed: 'לאמור' },
    ],
    presents: ['אוֹמֵר'],
    futures: ['יֹאמַר'],
    prepositions: [],
  },
};

// As the lookup answers for ישב from the fixture dictionary.
export const yashavEntry: Extract<DictionaryCandidate, { partOfSpeech: 'verb' }> = {
  id: 55,
  title: 'ישב',
  pointed: 'יָשַׁב',
  wiktionaryPartOfSpeech: 'verb',
  definitions: [
    'to sit, to be in a position with the torso upright and the legs supported',
    'to sit, to move into such a position',
    'to settle, to establish a residence',
  ],
  roots: ['י־ש־ב'],
  alternatives: [],
  etymologyNumber: '1',
  partOfSpeech: 'verb',
  verb: {
    binyan: "pa'al",
    infinitives: [
      {
        pointed: 'לָשֶׁבֶת',
        unpointed: 'לשבת',
      },
    ],
    presents: ['יוֹשֵׁב'],
    futures: ['יֵשֵׁב'],
    prepositions: [],
  },
};

// As the lookup answers for חיכה from the fixture dictionary.
export const chikaEntry: Extract<DictionaryCandidate, { partOfSpeech: 'verb' }> = {
  id: 42,
  title: 'חיכה',
  pointed: 'חִכָּה',
  wiktionaryPartOfSpeech: 'verb',
  definitions: ['to wait, wait for [with לְ־ ‘for’]'],
  roots: ['ח־כ־ה'],
  alternatives: [],
  partOfSpeech: 'verb',
  verb: {
    binyan: "pi'el",
    infinitives: [{ pointed: 'לְחַכּוֹת', unpointed: 'לחכות' }],
    presents: ['מְחַכֶּה'],
    futures: ['יְחַכֶּה'],
    prepositions: ['ל'],
  },
};

export type ServerRequest = { method: string; path: string; body: unknown };

type SaveBody = { fields: Record<string, string>; mod: number };
type AddBody = { fields: Record<string, string>; allowDuplicate: boolean };

// The id and `mod` are made up: the stub's notes never meet a real one.
function addedNote({ fields }: AddBody): Response {
  return Response.json({ noteId: 1, mod: 1, fields });
}

function savedNote(held: LoadedNote, { fields }: SaveBody): Response {
  return Response.json({ ...held, mod: held.mod + 1, fields: { ...held.fields, ...fields } });
}

const notInDictionary: DictionaryLookup = {
  match: 'exact',
  candidates: [],
  titleHasEntry: false,
  staleIndex: false,
};

/** How the stub answers each route; a route left out answers as a connected Anki with no notes. */
export type ServerReplies = {
  // What Anki answers to the status check's reads, or `closed` for none. The notes' reads answer
  // from the options below.
  ankiForReads?: FakeActionHandlers | 'closed';
  // The notes Anki's search for the word, the root or the English finds. Each defaults to none.
  foundByWord?: readonly NoteInfo[];
  foundByRoot?: readonly NoteInfo[];
  foundByMeaning?: readonly NoteInfo[];
  // The notes Anki holds, by id, joined by each one added; any other id answers 404.
  notes?: readonly LoadedNote[];
  // By default, a save writes its fields over the note and bumps its `mod`.
  saveNote?: (held: LoadedNote, body: SaveBody) => Response;
  // By default, Anki adds the note as sent.
  addNote?: (body: AddBody) => Response;
  // Or the error the index's route answered with.
  lookup?: DictionaryLookup | RouteError;
  storeMedia?: (body: { filename: string }) => Response;
  // `readings` defaults to none.
  forvoDownloads?: (word: string) => ForvoListing & { readings?: string[] };
  forvoFile?: (filename: string) => Response;
  // By default, Claude suggests nothing and finds no problems.
  suggest?: (request: SuggestRequest) => Suggestions | Promise<Suggestions>;
  verbMeanings?: (
    request: VerbMeaningsRequest,
  ) => VerbMeaningSuggestions | Promise<VerbMeaningSuggestions>;
  check?: (request: CheckRequest, signal?: AbortSignal) => NoteCheck | Promise<NoteCheck>;
};

/** Our server, answering the editor's API calls, and recording every request. */
export function stubServer({
  ankiForReads = ankiWithDeckAndNoteType,
  foundByWord = [],
  foundByRoot = [],
  foundByMeaning = [],
  notes = [],
  saveNote = savedNote,
  addNote = addedNote,
  lookup = notInDictionary,
  storeMedia = ({ filename }) => Response.json({ filename }),
  forvoDownloads = () => ({ kind: 'found', downloads: [] }),
  forvoFile = () => new Response('mp3 bytes'),
  suggest = () => ({}),
  verbMeanings = () => ({ meanings: [] }),
  check = () => ({ findings: [] }),
}: ServerReplies = {}) {
  const requests: ServerRequest[] = [];
  const held = [...notes];
  vi.mocked(lookUp)
    .mockReset()
    .mockImplementation(async () => {
      if (lookup instanceof Error) throw lookup;
      return lookup;
    });
  vi.mocked(askForSuggestions)
    .mockReset()
    .mockImplementation(async (request) => suggest(request));
  vi.mocked(askForVerbMeanings)
    .mockReset()
    .mockImplementation(async (request) => verbMeanings(request));
  vi.mocked(askForNoteCheck)
    .mockReset()
    .mockImplementation(async (request, signal) => check(request, signal));
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
    const body = init?.body === undefined ? undefined : JSON.parse(String(init.body));
    requests.push({ method: init?.method ?? 'GET', path: input, body });
    if (input === '/api/anki/read') {
      return answerAsReadRoute(
        ankiForReads === 'closed'
          ? 'closed'
          : {
              ...ankiHolding({ held, foundByWord, foundByRoot, foundByMeaning }),
              ...ankiForReads,
            },
        body,
      );
    }
    if (input === '/api/anki/notes') {
      const response = addNote(body);
      if (response.ok) held.push(await response.clone().json());
      return response;
    }
    if (input.startsWith('/api/anki/notes/')) {
      const note = held.find(({ noteId }) => input === `/api/anki/notes/${noteId}`);
      if (note === undefined) {
        return Response.json({ message: 'Anki has no Hebrew note' }, { status: 404 });
      }
      return init?.method === 'POST' ? saveNote(note, body) : Response.json(note);
    }
    if (input === '/api/anki/media') return storeMedia(body);
    const url = new URL(input, 'http://127.0.0.1');
    if (url.pathname === '/api/forvo/downloads') {
      return Response.json({ readings: [], ...forvoDownloads(url.searchParams.get('word') ?? '') });
    }
    if (url.pathname === '/api/forvo/downloads/file') {
      return forvoFile(url.searchParams.get('filename') ?? '');
    }
    return new Response(null, { status: 404 });
  });
  return requests;
}

// As Anki's `notesInfo` answers for a note the editor loaded.
function asNoteInfo({ noteId, mod, fields }: LoadedNote): NoteInfo {
  return {
    noteId,
    mod,
    modelName: NOTE_TYPE,
    fields: Object.fromEntries(
      Object.entries(fields).map(([name, value]) => [
        name,
        { value, order: FIELD_NAMES.indexOf(name) },
      ]),
    ),
  };
}

function noteIds(notes: readonly { noteId: number }[]): number[] {
  return notes.map(({ noteId }) => noteId);
}

// An Anki whose searches find what the test says, by the field each searches. A search by id finds
// only the notes Anki holds, so a note can be found by its word and gone by the time it opens.
function ankiHolding({
  held,
  foundByWord,
  foundByRoot,
  foundByMeaning,
}: {
  held: readonly LoadedNote[];
  foundByWord: readonly NoteInfo[];
  foundByRoot: readonly NoteInfo[];
  foundByMeaning: readonly NoteInfo[];
}): FakeActionHandlers {
  return {
    findNotes: ({ query }) => {
      const byId = query.match(/\bnid:(\d+)/);
      if (byId !== null) return noteIds(held).filter((noteId) => noteId === Number(byId[1]));
      if (query.includes('"Word:')) return noteIds(foundByWord);
      if (query.includes('"Root:')) return noteIds(foundByRoot);
      if (query.includes('"Meanings:')) return noteIds(foundByMeaning);
      throw new Error(`the stub's Anki can't search ${query}`);
    },
    notesInfo: ({ notes: requestedIds }) => {
      const all = [...held.map(asNoteInfo), ...foundByWord, ...foundByRoot, ...foundByMeaning];
      return requestedIds.flatMap((noteId) => all.find((note) => note.noteId === noteId) ?? []);
    },
    // Each file's bytes are its name, so a test can tell which file an element shows.
    retrieveMediaFile: ({ filename }) => Buffer.from(filename).toString('base64'),
  };
}

// As `/api/anki/read` does: Anki's own envelope, or a 502 when Anki is closed.
function answerAsReadRoute(
  ankiForReads: FakeActionHandlers | 'closed',
  { action, params }: { action: keyof FakeActionHandlers; params: unknown },
): Response {
  if (ankiForReads === 'closed')
    return Response.json({ message: closedAnkiMessage }, { status: 502 });
  const handler = ankiForReads[action] as ((params: unknown) => unknown) | undefined;
  if (handler === undefined) throw new Error(`the stub's Anki has no ${action}`);
  return Response.json({ result: handler(params), error: null });
}

/**
 * Has the browser make a blob URL for each file it shows, and answers with a reader of the file an
 * element shows, as its name and type, since the stub's Anki gives each file its name as its bytes.
 */
export function trackShownFiles() {
  const blobs = new Map<string, Blob>();
  URL.createObjectURL = vi.fn((blob: Blob) => {
    const url = `blob:${blobs.size}`;
    blobs.set(url, blob);
    return url;
  });
  URL.revokeObjectURL = vi.fn();
  return async (element: Element | null) => {
    const blob = blobs.get(element?.getAttribute('src') ?? '');
    return blob === undefined ? undefined : { name: await blob.text(), type: blob.type };
  };
}

/** What the editor asked Claude for, in order. */
export function suggestRequests(): SuggestRequest[] {
  return vi.mocked(askForSuggestions).mock.calls.map(([request]) => request);
}

export function verbMeaningsRequests(): VerbMeaningsRequest[] {
  return vi.mocked(askForVerbMeanings).mock.calls.map(([request]) => request);
}

export function checkRequests(): CheckRequest[] {
  return vi.mocked(askForNoteCheck).mock.calls.map(([request]) => request);
}

/** Each word the editor looked up, in order. */
export function lookedUpWords(): string[] {
  return vi.mocked(lookUp).mock.calls.map(([word]) => word);
}

/** The params of each read of `action` the editor asked Anki for, in order. */
export function ankiReads(requests: ServerRequest[], action: ReadAction): unknown[] {
  return requests
    .filter((request) => request.path === '/api/anki/read')
    .map((request) => request.body as { action: string; params: unknown })
    .filter((body) => body.action === action)
    .map((body) => body.params);
}

/** The searches the editor asked Anki for, in order. */
export function ankiSearches(requests: ServerRequest[]): string[] {
  return ankiReads(requests, 'findNotes').map((params) => (params as { query: string }).query);
}

export function mediaRequests(requests: ServerRequest[]) {
  return requests.filter((request) => request.path === '/api/anki/media');
}

export function saveRequests(requests: ServerRequest[]) {
  return requests.filter(
    (request) => request.method === 'POST' && request.path.startsWith('/api/anki/notes/'),
  );
}

export function addRequests(requests: ServerRequest[]) {
  return requests.filter((request) => request.path === '/api/anki/notes');
}

export async function renderConnectedEditor(
  replies: Omit<ServerReplies, 'ankiForReads'> = {},
  note?: LoadedNote,
  claude: ClaudeAccess = { kind: 'ready' },
) {
  const requests = stubServer(replies);
  render(CardEditor, { note, claude });
  await screen.findByText('Connected to Anki');
  return requests;
}

/** Says this word has no image, which a note needs unless it has one attached. */
export async function skipImage() {
  await fireEvent.click(screen.getByRole('checkbox', { name: 'No image for this word' }));
}

export function input(label: string) {
  return screen.getByLabelText(label) as HTMLInputElement;
}

// A field's section can share its name, as Notes does. Examples is a fieldset of rows.
export function noteField(fieldName: string) {
  return screen.getByLabelText(fieldName, {
    selector: 'textarea, fieldset',
  }) as HTMLTextAreaElement;
}

/** Each row of Examples, as its inputs hold it. */
export function exampleRows(): Example[] {
  function values(side: string) {
    return screen
      .getAllByLabelText(new RegExp(`^Example \\d+ in ${side}$`))
      .map((element) => (element as HTMLInputElement).value);
  }
  const english = values('English');
  return values('Hebrew').map((hebrew, index) => ({ hebrew, english: english[index] ?? '' }));
}

export async function typeExample(row: number, { hebrew, english }: Example) {
  await typeInto(input(`Example ${row} in Hebrew`), hebrew);
  await typeInto(input(`Example ${row} in English`), english);
}

export async function typeInto(element: HTMLElement, value: string) {
  await fireEvent.input(element, { target: { value } });
}

export async function choosePartOfSpeech(label: string) {
  await fireEvent.click(screen.getByRole('radio', { name: label }));
}

function prepositionSelect(meaning: string): HTMLSelectElement {
  return screen.getByRole('combobox', { name: `Preposition for ${meaning}` }) as HTMLSelectElement;
}

/** Chooses a verb meaning's preposition by the label the select shows, or `Choose…` to clear it. */
export async function choosePreposition(meaning: string, label: string) {
  const select = prepositionSelect(meaning);
  const option = [...select.options].find((each) => each.textContent?.trim() === label);
  if (option === undefined) throw new Error(`No preposition labeled ${label}`);
  await fireEvent.change(select, { target: { value: option.value } });
}

/** The label of a verb meaning's chosen preposition, or `undefined` while none is. */
export function chosenPreposition(meaning: string): string | undefined {
  const select = prepositionSelect(meaning);
  return select.value === '' ? undefined : select.selectedOptions[0]?.textContent?.trim();
}

export async function chooseNoun(gender: string) {
  await choosePartOfSpeech('Noun');
  await fireEvent.click(screen.getByRole('radio', { name: gender }));
}

export async function fillInputs({
  word,
  pointed,
  gloss,
}: {
  word: string;
  pointed: string;
  gloss: string;
}) {
  await typeInto(input('Hebrew word, without niqqud'), word);
  await typeInto(input('English meaning'), gloss);
  await typeInto(input('Hebrew word, with niqqud'), pointed);
}

export async function fillVerb(binyan: string, root: string, past = '') {
  await choosePartOfSpeech('Verb');
  await fireEvent.change(screen.getByRole('combobox', { name: 'Binyan' }), {
    target: { value: binyan },
  });
  await typeInto(input('Root, like דבר or ד.ב.ר'), root);
  if (past !== '') await typeInto(input('Past for “he”, without niqqud'), past);
}

/** Clicks Check and add, then Add to deck, and answers with the body of the first add sent. */
export async function addToDeck(requests: ServerRequest[]) {
  await fireEvent.click(screen.getByRole('button', { name: 'Check and add' }));
  await claudeAnswered();
  await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
  await screen.findByText('Added to the deck.');
  return addRequests(requests)[0]?.body;
}

// What the review says adding `fillDag`'s word makes.
export const CARDS_FOR_DAG = 'Adding דג will make three cards: Reading, Production, and Listening.';

export async function fillDag() {
  await fillInputs({ word: 'דג', pointed: 'דָּג', gloss: 'fish' });
  await choosePartOfSpeech('Other');
}

/** Claude declining, as `ServerReplies`' answers from Claude may. */
export function throwClaudeDeclined(): never {
  throw new AiError('Claude declined to answer.');
}

/**
 * A reply the test sends once it has done what the human does while waiting, as `reply` for one of
 * the questions to Claude, and the signal the editor asked with.
 */
export function heldReply<T>() {
  let send: (body: T) => void = () => {};
  let signal: AbortSignal | undefined;
  const reply = new Promise<T>((resolve) => {
    send = resolve;
  });
  return {
    reply: (_: unknown, sentWith?: AbortSignal) => {
      signal = sentWith;
      return reply;
    },
    send: (body: T) => send(body),
    signal: () => signal,
  };
}

/** Waits for Claude's check to answer, since the review can't be confirmed before it does. */
export async function claudeAnswered() {
  await waitFor(() => {
    if (document.querySelector('[aria-label="Claude\'s check"][aria-busy="true"]') !== null) {
      throw new Error('Claude is still checking');
    }
  });
}

export async function pressCmdEnter() {
  await fireEvent.keyDown(window, { key: 'Enter', metaKey: true });
}

/**
 * Matches the element whose whole text, with its spaces collapsed, is `text`, for a message that
 * sets Hebrew apart in a `<bdi>`, which the default matcher would read as a separate element.
 */
export function wholeText(text: string) {
  function collapsed(element: Element) {
    return element.textContent?.replace(/\s+/g, ' ').trim();
  }
  // The innermost such element, rather than every ancestor that holds it too.
  return (_: string, element: Element | null) =>
    element !== null &&
    collapsed(element) === text &&
    [...element.children].every((child) => collapsed(child) !== text);
}

/** The texts `element` is described by, in order, as a screen reader reads them after its name. */
export function descriptions(element: HTMLElement): string[] {
  return (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter((id) => id !== '')
    .map((id) => document.getElementById(id)?.textContent?.trim() ?? '');
}

export function addButton() {
  return screen.getByRole('button', { name: 'Check and add' }) as HTMLButtonElement;
}

/** Shows the next variant's fields, which a new word hides behind a button. */
export async function addVariant() {
  await fireEvent.click(screen.getByRole('button', { name: /^\+ (Add a|Another) variant$/ }));
}
