import type { DefinitionAsked, VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import verbMeaningsYashav from '@anki-hebrew/tests/fixtures/claude/verb-meanings-yashav.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { suggestVerbMeanings } from '#lib/ai/verb-meanings.ts';
import type { VerbMeaningsCase } from './cases.ts';
import { gradeVerbMeanings } from './grade.ts';

const request: VerbMeaningsRequest = {
  word: 'לשבת',
  pointed: 'לָשֶׁבֶת',
  meanings: [],
  dictionaryDefinitions: [
    'to sit, to be in a position with the torso upright and the legs supported',
    'to sit, to move into such a position',
    'to settle, to establish a residence',
  ].map((english) => ({ english, isCovered: false })),
  dictionaryPrepositions: [],
};

// What the recorded reply gets right.
const lashevet: VerbMeaningsCase = {
  name: 'lashevet',
  request,
  expected: [{ meaning: 'sit', takes: ['none'] }],
  combined: [[0, 1]],
  uncommon: [2],
};

const answer = await suggestVerbMeanings(request, fakeClaude(verbMeaningsYashav));

function problemsWith(expectations: Partial<VerbMeaningsCase>): string[] {
  return gradeVerbMeanings({ ...lashevet, ...expectations }, answer).problems;
}

describe('gradeVerbMeanings', () => {
  test('passes a right answer, and lists it to read', () => {
    expect(gradeVerbMeanings(lashevet, answer)).toEqual({
      problems: [],
      lines: [
        'lashevet:',
        '  to sit, sit down [none] from definition 1, definition 2 | The seat often follows with ' +
          'על (“on”), as in ישבתי על הכיסא, but that only says where.',
        '    1: to be sitting',
        '    2: to sit down',
        '  to work on, spend time on (a task) [על] from ',
        '  (formal) to settle, dwell [ב] from definition 3',
      ],
    });
  });

  test('names a meaning the answer lacks', () => {
    expect(problemsWith({ expected: [{ meaning: 'stand', takes: ['none'] }] })).toEqual([
      'MISSING lashevet: no meaning with “stand”',
    ]);
  });

  test('names a wrong preposition', () => {
    expect(problemsWith({ expected: [{ meaning: 'sit', takes: ['על'] }] })).toEqual([
      'WRONG lashevet: “to sit, sit down” takes none',
    ]);
  });

  test('names definitions that should have combined, and ones that shouldn’t', () => {
    expect(problemsWith({ combined: [[1, 2]] })).toEqual([
      'APART lashevet: definitions 2, 3',
      'COMBINED lashevet: “to sit, sit down”',
    ]);
  });

  test('names a combination with no wording for each definition alone', () => {
    const meanings = answer.meanings.map(({ separately: _, ...meaning }) => meaning);
    expect(gradeVerbMeanings(lashevet, { meanings }).problems).toEqual([
      'NOT SEPARATELY lashevet: “to sit, sit down”',
    ]);
  });

  test('names an uncommon meaning with no label, or before an everyday one', () => {
    expect(problemsWith({ uncommon: [0] })).toEqual([
      'UNLABELED lashevet: “to sit, sit down”',
      'TOO EARLY lashevet: “to sit, sit down”',
    ]);
  });

  test('names a definition the answer skips', () => {
    const meanings = answer.meanings.slice(0, 2);
    expect(gradeVerbMeanings(lashevet, { meanings }).problems).toEqual([
      'SKIPPED lashevet: “to settle, to establish a residence”',
    ]);
  });

  test('names a preposition the learner chose that the answer overrides', () => {
    const dictionaryDefinitions = request.dictionaryDefinitions.map(
      ({ english }, index): DefinitionAsked =>
        index === 2
          ? { english, isCovered: false, preposition: 'את' }
          : { english, isCovered: false },
    );
    expect(problemsWith({ request: { ...request, dictionaryDefinitions } })).toEqual([
      'OVERRODE lashevet: את for “to settle, to establish a residence”',
    ]);
  });

  test('names a line of the learner’s that the answer rewords', () => {
    expect(problemsWith({ request: { ...request, meanings: [{ english: 'to sit' }] } })).toEqual([
      'REWORDED lashevet: “to sit”',
    ]);
  });
});
