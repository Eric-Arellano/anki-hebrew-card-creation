import { AnkiRefusal } from '@anki-hebrew/anki/client.ts';
import { closedAnki, fakeAnki } from '@anki-hebrew/anki/testing/fake-anki.ts';
import fieldNames from '@anki-hebrew/tests/fixtures/anki/model-field-names-hebrew.json' with {
  type: 'json',
};
import { isHttpError } from '@sveltejs/kit';
import { describe, expect, test } from 'vitest';
import { _forwardReadToAnki } from './+server.ts';

function postRequest(body: unknown) {
  return new Request('http://127.0.0.1:5173/api/anki/read', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

describe('_forwardReadToAnki', () => {
  test('answers a read with the result, as AnkiConnect would', async () => {
    const { anki, calls } = fakeAnki({ modelFieldNames: () => fieldNames });
    const response = await _forwardReadToAnki(
      anki,
      postRequest({ action: 'modelFieldNames', params: { modelName: 'Hebrew' } }),
    );
    expect(await response.json()).toEqual({ result: fieldNames, error: null });
    expect(calls).toEqual([{ action: 'modelFieldNames', params: { modelName: 'Hebrew' } }]);
  });

  test('sends a read that takes no params without any', async () => {
    const { anki, calls } = fakeAnki({ version: () => 6 });
    const response = await _forwardReadToAnki(anki, postRequest({ action: 'version' }));
    expect(await response.json()).toEqual({ result: 6, error: null });
    expect(calls).toEqual([{ action: 'version', params: undefined }]);
  });

  describe('when Anki refuses', () => {
    test("answers with Anki's reason in the reply, not an HTTP error", async () => {
      const { anki } = fakeAnki({
        modelFieldNames: () => {
          throw new AnkiRefusal('modelFieldNames', 'model was not found: Hebrew 2');
        },
      });
      const response = await _forwardReadToAnki(
        anki,
        postRequest({ action: 'modelFieldNames', params: { modelName: 'Hebrew 2' } }),
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        result: null,
        error: 'model was not found: Hebrew 2',
      });
    });
  });

  describe('when the action is not a read', () => {
    test.each([
      ['addNote', { note: {} }],
      ['updateNoteFields', { note: { id: 1751686072898, fields: { Word: 'כלב' } } }],
      ['storeMediaFile', { filename: 'a.jpg', data: 'AA==' }],
      ['deleteNotes', { notes: [1751686072898] }],
      ['__proto__', {}],
      ['constructor', {}],
    ])('answers 403 to %s without calling Anki', async (action, params) => {
      const { anki, calls } = fakeAnki({});
      await expect(_forwardReadToAnki(anki, postRequest({ action, params }))).rejects.toSatisfy(
        (error) => isHttpError(error, 403),
      );
      expect(calls).toEqual([]);
    });
  });

  describe('when the body is wrong', () => {
    test.each([
      ['no action', { params: {} }],
      ['an action that is not a string', { action: ['version'] }],
      ['a key AnkiConnect would read', { action: 'version', key: 'secret' }],
      ['a version of its own', { action: 'version', version: 5 }],
    ])('answers 400 to %s without calling Anki', async (_, body) => {
      const { anki, calls } = fakeAnki({ version: () => 6 });
      await expect(_forwardReadToAnki(anki, postRequest(body))).rejects.toSatisfy((error) =>
        isHttpError(error, 400),
      );
      expect(calls).toEqual([]);
    });
  });

  describe('when Anki is closed', () => {
    test('answers 502', async () => {
      await expect(
        _forwardReadToAnki(closedAnki, postRequest({ action: 'version' })),
      ).rejects.toSatisfy((error) => isHttpError(error, 502));
    });
  });
});
