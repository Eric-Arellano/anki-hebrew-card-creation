import { describe, expect, test } from 'vitest';
import { recordingCaution } from './recording.ts';

const SEFER_READINGS = ['סֵפֶר', 'סַפָּר', 'סָפַר'];

describe('recordingCaution', () => {
  describe('when the spelling has one reading', () => {
    test('says nothing', () => {
      expect(recordingCaution(['כֶּלֶב'], 'כֶּלֶב')).toBeUndefined();
      expect(recordingCaution([], '')).toBeUndefined();
    });
  });

  describe('when the spelling has two readings', () => {
    test('names one to listen for, apart from the other', () => {
      expect(recordingCaution(['שֶׁקֶט', 'שָׁקֵט'], 'שֶׁקֶט')).toEqual({
        listenFor: 'שֶׁקֶט',
        others: ['שָׁקֵט'],
      });
    });
  });

  describe('when the note’s niqqud is one of the readings', () => {
    test('names it to listen for, apart from the others', () => {
      expect(recordingCaution(SEFER_READINGS, 'סַפָּר')).toEqual({
        listenFor: 'סַפָּר',
        others: ['סֵפֶר', 'סָפַר'],
      });
    });

    test('names it as the note points it', () => {
      const withMeteg = 'סֵֽפֶר';
      expect(recordingCaution(SEFER_READINGS, ` ${withMeteg}`)).toEqual({
        listenFor: withMeteg,
        others: ['סַפָּר', 'סָפַר'],
      });
    });
  });

  describe('when the note’s niqqud is none of the readings', () => {
    test.each([
      ['blank', ''],
      ['another reading', 'סִפֵּר'],
    ])('lists every reading, with niqqud %s', (_, pointed) => {
      expect(recordingCaution(SEFER_READINGS, pointed)).toEqual({
        listenFor: undefined,
        others: SEFER_READINGS,
      });
    });
  });
});
