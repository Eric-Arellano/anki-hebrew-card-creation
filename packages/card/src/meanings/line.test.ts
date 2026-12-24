import { describe, expect, test } from 'vitest';
import { currentNote, type MeaningLine, prepositionLabel } from './line.ts';

describe('prepositionLabel', () => {
  test('points a preposition', () => {
    expect(prepositionLabel('את')).toBe('אֶת');
  });

  test('names the choice of none', () => {
    expect(prepositionLabel('none')).toBe('None');
  });
});

describe('currentNote', () => {
  const note = { preposition: 'את' as const, instead: 'ל' as const };

  test('goes once the learner chooses another preposition', () => {
    const line: MeaningLine = { english: 'to help', preposition: 'את', claude: { note } };
    expect(currentNote(line)).toEqual(note);
    expect(currentNote({ ...line, preposition: 'ל' })).toBeUndefined();
  });

  test('is nothing for a line Claude said nothing of', () => {
    expect(currentNote({ english: 'to help' })).toBeUndefined();
  });
});
