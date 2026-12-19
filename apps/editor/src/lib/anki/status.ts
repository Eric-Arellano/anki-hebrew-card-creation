import { AnkiError, type AnkiReadClient } from '@anki-hebrew/anki/client.ts';
import { DECK, FIELD_NAMES, NOTE_TYPE } from '@anki-hebrew/anki/note-type.ts';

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

function findFieldDrift(
  expectedFieldNames: readonly string[],
  liveFieldNames: readonly string[],
): FieldDrift {
  return {
    missingFromAnki: expectedFieldNames.filter((name) => !liveFieldNames.includes(name)),
    unexpectedInAnki: liveFieldNames.filter((name) => !expectedFieldNames.includes(name)),
  };
}

export async function getAnkiStatus(anki: AnkiReadClient): Promise<AnkiStatus> {
  try {
    const [ankiConnectVersion, deckNames, noteTypeNames] = await Promise.all([
      anki('version'),
      anki('deckNames'),
      anki('modelNames'),
    ]);
    const deckFound = deckNames.includes(DECK);
    if (!noteTypeNames.includes(NOTE_TYPE)) {
      return { kind: 'connected', ankiConnectVersion, deckFound, noteType: { found: false } };
    }

    const liveFieldNames = await anki('modelFieldNames', { modelName: NOTE_TYPE });
    const drift = findFieldDrift(FIELD_NAMES, liveFieldNames);
    return {
      kind: 'connected',
      ankiConnectVersion,
      deckFound,
      noteType: { found: true, liveFieldNames, drift },
    };
  } catch (error) {
    if (error instanceof AnkiError) return { kind: 'error', message: error.message };
    throw error;
  }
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
