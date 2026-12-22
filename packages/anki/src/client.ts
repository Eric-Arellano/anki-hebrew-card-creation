import { z } from 'zod';

const noteInfoSchema = z.object({
  noteId: z.number(),
  modelName: z.string(),
  // Seconds since the epoch of the note's last edit or sync, which reviewing a card leaves alone.
  mod: z.number(),
  fields: z.record(z.string(), z.object({ value: z.string(), order: z.number() })),
});

export type NoteInfo = z.infer<typeof noteInfoSchema>;

// The allowlist. Nothing here deletes a note. `addNote` adds one and `updateNoteFields` edits one,
// each only when the human clicks its button, and an edit leaves tags, deck and scheduling alone.
// `storeMediaFile` only adds a file to the media folder, and `retrieveMediaFile` only reads one. An
// action missing from this object can't be typed or sent. The list is also spelled out in
// AGENTS.md, enforced on Bash by `.claude/hooks/anki-guard.sh`, and answered in Python, the reads by
// `apps/addon/src/hebrew_editor/ankiconnect.py` and the writes by `sandbox/server.py` beside it, whose
// tests check them against this one: change all four together.
// *Rejected: AGENTS.md pointing here instead, because the hook has to stay independent of app
// code, and a rule you have to open another file to read gets skipped.*
const resultSchemaByAllowedAction = {
  version: z.number(),
  deckNames: z.array(z.string()),
  modelNames: z.array(z.string()),
  modelFieldNames: z.array(z.string()),
  modelFieldDescriptions: z.array(z.string()),
  // Keyed by card template name.
  modelTemplates: z.record(z.string(), z.object({ Front: z.string(), Back: z.string() })),
  // The note type's Styling, which defines the classes the editor's HTML uses, like `prep`.
  modelStyling: z.object({ css: z.string() }),
  findNotes: z.array(z.number()),
  notesInfo: z.array(noteInfoSchema),
  // The new note's id.
  addNote: z.number(),
  updateNoteFields: z.null(),
  // The name Anki stored the file under, which may not be the one requested.
  storeMediaFile: z.string(),
  // The file's bytes in base64, or `false` when the media folder has no such file.
  retrieveMediaFile: z.union([z.base64(), z.literal(false)]),
};

export type AllowedAction = keyof typeof resultSchemaByAllowedAction;

function isAllowedAction(action: string): action is AllowedAction {
  return Object.hasOwn(resultSchemaByAllowedAction, action);
}

// What the browser may ask for by name, through the server's pass-through and later the add-on's.
// Writes stay out: each has its own route, whose checks a page can't skip. Listed rather than
// derived, so an action added to the allowlist stays off this list until someone puts it here.
const READ_ACTIONS = [
  'version',
  'deckNames',
  'modelNames',
  'modelFieldNames',
  'modelFieldDescriptions',
  'modelTemplates',
  'modelStyling',
  'findNotes',
  'notesInfo',
  'retrieveMediaFile',
] as const satisfies readonly AllowedAction[];

export type ReadAction = (typeof READ_ACTIONS)[number];

export function isReadAction(action: string): action is ReadAction {
  return (READ_ACTIONS as readonly string[]).includes(action);
}

export type ActionParams = {
  version: undefined;
  deckNames: undefined;
  modelNames: undefined;
  modelFieldNames: { modelName: string };
  modelFieldDescriptions: { modelName: string };
  modelTemplates: { modelName: string };
  modelStyling: { modelName: string };
  findNotes: { query: string };
  notesInfo: { notes: number[] };
  // Its `audio` and `picture` stay out for the reason `storeMediaFile`'s `url` does. Anki checks
  // for a duplicate by the first field, across the collection.
  addNote: {
    note: {
      deckName: string;
      modelName: string;
      fields: Record<string, string>;
      tags: string[];
      options: { allowDuplicate: boolean };
    };
  };
  // Only the fields named change. Its `audio` and `picture` stay out for the reason
  // `storeMediaFile`'s `url` does.
  updateNoteFields: { note: { id: number; fields: Record<string, string> } };
  // The add-on replaces an existing file by default, which would silently change another note's
  // media. With `false`, different bytes under a taken name get a new name. Its `url` stays out
  // because that has Anki fetch a third-party site on this tool's behalf.
  storeMediaFile: { filename: string; data: string; deleteExisting: false };
  retrieveMediaFile: { filename: string };
};

export type ActionResult<A extends AllowedAction> = z.infer<
  (typeof resultSchemaByAllowedAction)[A]
>;

type ClientLimitedTo<Permitted extends AllowedAction> = <A extends Permitted>(
  action: A,
  ...params: ActionParams[A] extends undefined ? [] : [ActionParams[A]]
) => Promise<ActionResult<A>>;

export type AnkiClient = ClientLimitedTo<AllowedAction>;
export type AnkiReadClient = ClientLimitedTo<ReadAction>;

/** Sends one request and answers with AnkiConnect's JSON envelope, or throws an `AnkiError`. */
export type AnkiTransport = (action: AllowedAction, params: unknown) => Promise<unknown>;

/** Anki is closed, refused the request, or answered with something we don't understand. */
export class AnkiError extends Error {
  override name = 'AnkiError';
}

/** Anki refused the request, with `reason` the error text it sent. */
export class AnkiRefusal extends AnkiError {
  override name = 'AnkiRefusal';
  readonly reason: string;

  constructor(action: AllowedAction, reason: string) {
    super(`AnkiConnect refused ${action}: ${reason}`);
    this.reason = reason;
  }
}

const responseEnvelopeSchema = z.object({ result: z.unknown(), error: z.string().nullable() });

// Most often Anki is closed. AnkiConnect is named for the learner who never installed it.
export const UNREACHABLE_MESSAGE =
  "Anki isn't answering. Open Anki, and make sure it has the AnkiConnect add-on.";

function ankiConnectAt(ankiConnectUrl: string): AnkiTransport {
  return async (action, params) => {
    let response: Response;
    try {
      response = await fetch(ankiConnectUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, version: 6, params }),
        // A redirect could carry the card's contents off this machine.
        redirect: 'error',
      });
    } catch (cause) {
      throw new AnkiError(UNREACHABLE_MESSAGE, { cause });
    }
    if (!response.ok) {
      throw new AnkiError(`AnkiConnect answered ${response.status} to ${action}`);
    }
    return response.json().catch(() => undefined);
  };
}

export function createAnkiClient(ankiConnectUrl: string): AnkiClient {
  return clientLimitedTo(isAllowedAction, ankiConnectAt(ankiConnectUrl));
}

export function createAnkiReadClient(transport: AnkiTransport): AnkiReadClient {
  return clientLimitedTo(isReadAction, transport);
}

// Checks the reply as AnkiConnect's, whatever carried it, so a pass-through can't loosen the checks.
function clientLimitedTo<Permitted extends AllowedAction>(
  isPermitted: (action: string) => action is Permitted,
  transport: AnkiTransport,
): ClientLimitedTo<Permitted> {
  return async (action, ...[params]) => {
    // The types already refuse other actions; this refuses them from untyped callers too.
    if (!isPermitted(action)) {
      throw new AnkiError(`AnkiConnect action not allowed: ${action}`);
    }

    const envelope = responseEnvelopeSchema.safeParse(await transport(action, params));
    if (!envelope.success) {
      throw new AnkiError(`AnkiConnect sent an unexpected reply to ${action}`);
    }
    if (envelope.data.error !== null) {
      throw new AnkiRefusal(action, envelope.data.error);
    }

    const result = resultSchemaByAllowedAction[action].safeParse(envelope.data.result);
    if (!result.success) {
      throw new AnkiError(`AnkiConnect sent an unexpected result for ${action}`);
    }
    return result.data as ActionResult<typeof action>;
  };
}
