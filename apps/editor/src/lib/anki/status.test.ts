import { FIELD_NAMES } from '@anki-hebrew/anki/note-type.ts';
import { closedAnki, closedAnkiMessage, fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { ankiStatusProblem, type FieldDrift, fieldOrder, getAnkiStatus } from './status.ts';

function connectedWithDrift(drift: FieldDrift) {
  return {
    kind: 'connected',
    ankiConnectVersion: 6,
    deckFound: true,
    noteType: { found: true, liveFieldNames: fieldNames, drift },
  } as const;
}

describe('getAnkiStatus', () => {
  function connectedAnkiWithFields(liveFieldNames: string[]) {
    return fakeAnki({
      version: () => 6,
      deckNames: () => ['Default', 'Hebrew'],
      modelNames: () => ['Basic', 'Hebrew'],
      modelFieldNames: () => liveFieldNames,
    });
  }

  describe('when Anki matches the note type', () => {
    test('reports the live fields and no drift', async () => {
      const { anki, calls } = connectedAnkiWithFields(fieldNames);
      expect(await getAnkiStatus(anki)).toEqual({
        kind: 'connected',
        ankiConnectVersion: 6,
        deckFound: true,
        noteType: {
          found: true,
          liveFieldNames: fieldNames,
          drift: { missingFromAnki: [], unexpectedInAnki: [] },
        },
      });
      expect(calls).toContainEqual({ action: 'modelFieldNames', params: { modelName: 'Hebrew' } });
    });
  });

  describe('when a field has been renamed in Anki', () => {
    test('names the field on both sides', async () => {
      const fieldNamesWithNotesRenamed = fieldNames.map((name) =>
        name === 'Notes' ? 'Comments' : name,
      );
      const { anki } = connectedAnkiWithFields(fieldNamesWithNotesRenamed);
      expect(await getAnkiStatus(anki)).toEqual({
        kind: 'connected',
        ankiConnectVersion: 6,
        deckFound: true,
        noteType: {
          found: true,
          liveFieldNames: fieldNamesWithNotesRenamed,
          drift: { missingFromAnki: ['Notes'], unexpectedInAnki: ['Comments'] },
        },
      });
    });
  });

  describe('when the deck and note type are missing', () => {
    test('says so without asking for fields', async () => {
      const { anki, calls } = fakeAnki({
        version: () => 6,
        deckNames: () => ['Default'],
        modelNames: () => ['Basic'],
      });
      expect(await getAnkiStatus(anki)).toEqual({
        kind: 'connected',
        ankiConnectVersion: 6,
        deckFound: false,
        noteType: { found: false },
      });
      expect(calls.map((call) => call.action)).not.toContain('modelFieldNames');
    });
  });

  describe('when Anki is closed', () => {
    test('reports the error', async () => {
      expect(await getAnkiStatus(closedAnki)).toEqual({
        kind: 'error',
        message: closedAnkiMessage,
      });
    });
  });

  describe('when something other than Anki fails', () => {
    test('rethrows', async () => {
      const { anki } = fakeAnki({
        version: () => {
          throw new TypeError('bug');
        },
        deckNames: () => ['Default'],
        modelNames: () => ['Basic'],
      });
      await expect(getAnkiStatus(anki)).rejects.toThrow(new TypeError('bug'));
    });
  });
});

describe('ankiStatusProblem', () => {
  describe('when Anki matches the note type', () => {
    test('finds none', () => {
      expect(
        ankiStatusProblem(connectedWithDrift({ missingFromAnki: [], unexpectedInAnki: [] })),
      ).toBeUndefined();
    });
  });

  describe('when Anki could not be reached', () => {
    test('passes on the error', () => {
      expect(ankiStatusProblem({ kind: 'error', message: 'Is Anki open?' })).toEqual({
        message: 'Is Anki open?',
      });
    });
  });

  describe('when the deck or note type is missing', () => {
    test('names the deck first', () => {
      expect(
        ankiStatusProblem({
          kind: 'connected',
          ankiConnectVersion: 6,
          deckFound: false,
          noteType: { found: false },
        }),
      ).toEqual({
        message:
          'Anki has no deck named “Hebrew”. If you renamed that deck, rename it “Hebrew” again. Otherwise, import the Hebrew starter deck into Anki.',
      });
    });

    test('names the note type', () => {
      expect(
        ankiStatusProblem({
          kind: 'connected',
          ankiConnectVersion: 6,
          deckFound: true,
          noteType: { found: false },
        }),
      ).toEqual({
        message:
          'Anki has no note type named “Hebrew”. If you renamed that note type, rename it “Hebrew” again in “Tools › Manage Note Types”. Otherwise, import the Hebrew starter deck into Anki.',
      });
    });
  });

  describe('when the fields have drifted', () => {
    test('names each drifted field', () => {
      expect(
        ankiStatusProblem(
          connectedWithDrift({ missingFromAnki: ['Notes'], unexpectedInAnki: ['Comments'] }),
        ),
      ).toEqual({
        message:
          "Anki's “Hebrew” note type has no field named “Notes”. It also has a field named “Comments” that this app doesn't know. " +
          'If you renamed a field, rename it back in Anki. Choose “Tools › Manage Note Types”, select “Hebrew” and click “Fields”. ' +
          'Otherwise, send the details to whoever set up the app for you.',
        details:
          'packages/anki/src/note-type.ts and the Hebrew note type disagree on fields (missing from Anki: Notes; not in note-type.ts: Comments)',
      });
    });

    test('leaves out a side that has no drift, and lists several fields', () => {
      expect(
        ankiStatusProblem(
          connectedWithDrift({ missingFromAnki: [], unexpectedInAnki: ['Comments', 'Tags'] }),
        ),
      ).toEqual({
        message:
          "Anki's “Hebrew” note type has fields named “Comments” and “Tags” that this app doesn't know. " +
          'If you renamed a field, rename it back in Anki. Choose “Tools › Manage Note Types”, select “Hebrew” and click “Fields”. ' +
          'Otherwise, send the details to whoever set up the app for you.',
        details:
          'packages/anki/src/note-type.ts and the Hebrew note type disagree on fields (not in note-type.ts: Comments, Tags)',
      });
    });
  });
});

describe('fieldOrder', () => {
  test("follows Anki's order once Anki gives one", () => {
    const liveFieldNames = [...fieldNames].reverse();
    const drift = { missingFromAnki: [], unexpectedInAnki: [] };
    expect(
      fieldOrder({
        kind: 'connected',
        ankiConnectVersion: 6,
        deckFound: true,
        noteType: { found: true, liveFieldNames, drift },
      }),
    ).toEqual(liveFieldNames);
  });

  describe('while Anki is being checked', () => {
    test("follows note-type.ts's order", () => {
      expect(fieldOrder(undefined)).toEqual(FIELD_NAMES);
    });
  });

  describe('when Anki has no such note type', () => {
    test("follows note-type.ts's order", () => {
      expect(
        fieldOrder({
          kind: 'connected',
          ankiConnectVersion: 6,
          deckFound: true,
          noteType: { found: false },
        }),
      ).toEqual(FIELD_NAMES);
    });
  });
});
