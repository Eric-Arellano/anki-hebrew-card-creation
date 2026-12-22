import type { DefinitionAsked, VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import verbMeaningsAmar from '@anki-hebrew/tests/fixtures/claude/verb-meanings-amar.json' with {
  type: 'json',
};
import verbMeaningsLishmor from '@anki-hebrew/tests/fixtures/claude/verb-meanings-lishmor.json' with {
  type: 'json',
};
import verbMeaningsYashav from '@anki-hebrew/tests/fixtures/claude/verb-meanings-yashav.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { VERB_MEANING_PREPOSITION_HELP } from '#lib/field-help.ts';
import {
  suggestVerbMeanings,
  toVerbMeaningSuggestions,
  verbMeaningLines,
  verbMeaningsPrompt,
} from './verb-meanings.ts';

// As the dictionary has שָׁמַר.
const lishmor: VerbMeaningsRequest = {
  word: 'לשמור',
  pointed: 'לִשְׁמֹר',
  meanings: [{ english: 'to keep, guard' }],
  dictionaryDefinitions: ['to guard', '(by extension) to keep', '(computing) to save'].map(
    unanswered,
  ),
  dictionaryPrepositions: [],
};

type AnswerLine = Parameters<typeof toVerbMeaningSuggestions>[0]['meanings'][number];

function answerLine(line: Partial<AnswerLine> = {}): AnswerLine {
  return {
    from: null,
    definitions: [],
    english: 'to keep',
    separately: [],
    preposition: 'את',
    note: null,
    ...line,
  };
}

function unanswered(english: string): DefinitionAsked {
  return { english, isCovered: false };
}

describe('verbMeaningLines', () => {
  test('numbers each meaning, ending in its preposition, none, or that none is chosen', () => {
    expect(
      verbMeaningLines([
        { english: 'to keep', preposition: 'את' },
        { english: 'to sleep', preposition: 'none' },
        { english: 'to guard' },
      ]),
    ).toBe('1. to keep [את]\n2. to sleep [none]\n3. to guard [not chosen]');
  });
});

describe('verbMeaningsPrompt', () => {
  test('sends the verb, its niqqud, the dictionary’s definitions and the learner’s lines', () => {
    expect(verbMeaningsPrompt(lishmor).user).toBe(
      [
        'Verb: לשמור',
        'With niqqud: לִשְׁמֹר',
        'Dictionary definitions:',
        '1. to guard',
        '2. (by extension) to keep',
        '3. (computing) to save',
        'The learner’s lines:',
        '1. to keep, guard [not chosen]',
      ].join('\n'),
    );
  });

  test('marks a definition that is covered, or has a preposition chosen', () => {
    const { user } = verbMeaningsPrompt({
      ...lishmor,
      dictionaryDefinitions: [
        { english: 'to guard', isCovered: true },
        { english: '(by extension) to keep', isCovered: false, preposition: 'את' },
      ],
    });
    expect(user).toContain(
      '\n1. to guard — covered\n2. (by extension) to keep — the learner chose את\n',
    );
  });

  test('gives the help the learner reads', () => {
    const { system } = verbMeaningsPrompt(lishmor);
    expect(system).toContain(VERB_MEANING_PREPOSITION_HELP.lead);
    for (const line of VERB_MEANING_PREPOSITION_HELP.cases) expect(system).toContain(`- ${line}`);
  });

  describe('with the dictionary’s prepositions', () => {
    test('names them for the whole verb', () => {
      const { user } = verbMeaningsPrompt({ ...lishmor, dictionaryPrepositions: ['ל'] });
      expect(user).toContain(
        'Prepositions the dictionary names for the verb, though not for which meaning: ל',
      );
    });
  });

  describe('with nothing but the verb and a line', () => {
    test('leaves out the niqqud and the meanings', () => {
      const { user } = verbMeaningsPrompt({ ...lishmor, pointed: ' ', dictionaryDefinitions: [] });
      expect(user).toBe('Verb: לשמור\nThe learner’s lines:\n1. to keep, guard [not chosen]');
    });
  });

  describe('with no lines yet', () => {
    test('says so', () => {
      expect(verbMeaningsPrompt({ ...lishmor, meanings: [] }).user).toMatch(
        /\nThe learner has written no lines yet\.$/,
      );
    });
  });
});

describe('toVerbMeaningSuggestions', () => {
  test('turns Claude’s numbers into indices from 0, and trims what it keeps', () => {
    expect(
      toVerbMeaningSuggestions(
        {
          meanings: [
            answerLine({ from: 1, english: ' to keep, guard ', note: ' ok ' }),
            answerLine({ definitions: [3], english: ' to save ' }),
          ],
        },
        lishmor,
      ),
    ).toEqual({
      meanings: [
        {
          english: 'to keep, guard',
          preposition: 'את',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
          note: 'ok',
        },
        { english: 'to save', preposition: 'את', fromDefinitionIndices: [2] },
      ],
    });
  });

  describe('a `from` that names none of the rows', () => {
    test.each([0, 2])('is a meaning Claude added, for %i', (from) => {
      expect(
        toVerbMeaningSuggestions({ meanings: [answerLine({ from })] }, lishmor).meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [] }]);
    });
  });

  describe('definitions that name none of the dictionary’s, or one twice', () => {
    test('leaves them out', () => {
      expect(
        toVerbMeaningSuggestions({ meanings: [answerLine({ definitions: [0, 2, 4, 2] })] }, lishmor)
          .meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [1] }]);
    });
  });

  describe('a covered definition', () => {
    const covered: VerbMeaningsRequest = {
      ...lishmor,
      dictionaryDefinitions: [
        { english: 'to guard', isCovered: true },
        { english: '(by extension) to keep', isCovered: false },
      ],
    };

    test('is left out, with a meaning drawn from nothing else', () => {
      expect(
        toVerbMeaningSuggestions(
          {
            meanings: [
              answerLine({ from: 1, definitions: [1] }),
              answerLine({ definitions: [1], english: 'to guard' }),
              answerLine({ definitions: [1, 2], english: 'to hold on to' }),
            ],
          },
          covered,
        ).meanings,
      ).toEqual([
        { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
        { english: 'to hold on to', preposition: 'את', fromDefinitionIndices: [1] },
      ]);
    });
  });

  describe('a meaning of both a row and a definition', () => {
    test('is one for each', () => {
      expect(
        toVerbMeaningSuggestions({ meanings: [answerLine({ from: 1, definitions: [2] })] }, lishmor)
          .meanings,
      ).toEqual([
        { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
        { english: 'to keep', preposition: 'את', fromDefinitionIndices: [1] },
      ]);
    });
  });

  describe('a meaning that combines definitions', () => {
    test('keeps each one’s separate wording that names one of them and passes the guards', () => {
      expect(
        toVerbMeaningSuggestions(
          {
            meanings: [
              answerLine({
                definitions: [1, 2],
                separately: [
                  { definition: 1, english: ' to guard ' },
                  { definition: 2, english: 'to keep את' },
                  { definition: 3, english: 'to save' },
                ],
              }),
            ],
          },
          lishmor,
        ).meanings,
      ).toEqual([
        {
          english: 'to keep',
          preposition: 'את',
          fromDefinitionIndices: [0, 1],
          separately: [{ definitionIndex: 0, english: 'to guard' }],
        },
      ]);
    });

    test('needs no separate wording for one definition', () => {
      const separately = [{ definition: 2, english: 'to keep' }];
      expect(
        toVerbMeaningSuggestions(
          { meanings: [answerLine({ definitions: [2], separately })] },
          lishmor,
        ).meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [1] }]);
    });
  });

  describe('a meaning that repeats an earlier one’s English and preposition', () => {
    test('folds into the earlier one, which is drawn from the definitions of both', () => {
      expect(
        toVerbMeaningSuggestions(
          {
            meanings: [
              answerLine({ definitions: [1], note: 'first' }),
              answerLine({ english: ' to keep ', definitions: [2, 1], note: 'second' }),
            ],
          },
          lishmor,
        ).meanings,
      ).toEqual([
        {
          english: 'to keep',
          preposition: 'את',
          fromDefinitionIndices: [0, 1],
          note: 'first',
        },
      ]);
    });

    test('stays where its preposition differs, since a row tells the two apart', () => {
      expect(
        toVerbMeaningSuggestions(
          { meanings: [answerLine(), answerLine({ preposition: 'על' })] },
          lishmor,
        ).meanings,
      ).toEqual([
        { english: 'to keep', preposition: 'את', fromDefinitionIndices: [] },
        { english: 'to keep', preposition: 'על', fromDefinitionIndices: [] },
      ]);
    });
  });

  describe('English that fails a guard', () => {
    test.each([
      ['Hebrew', 'to keep את'],
      ['markup', 'to keep <b>'],
      ['a line break', 'to keep\nto guard'],
      ['nothing', ' '],
    ])('drops the meaning, for %s', (_, english) => {
      expect(
        toVerbMeaningSuggestions({ meanings: [answerLine({ english })] }, lishmor).meanings,
      ).toEqual([]);
    });
  });

  describe('a note that fails a guard', () => {
    test('leaves it off', () => {
      expect(
        toVerbMeaningSuggestions(
          { meanings: [answerLine({ note: 'a <b>bold</b> note' })] },
          lishmor,
        ).meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [] }]);
    });
  });
});

describe('suggestVerbMeanings', () => {
  test('answers with Claude’s meanings of a row, each pointing at it', async () => {
    // As the reply was captured, with no entry picked.
    const withoutEntry: VerbMeaningsRequest = { ...lishmor, dictionaryDefinitions: [] };
    expect(await suggestVerbMeanings(withoutEntry, fakeClaude(verbMeaningsLishmor))).toEqual({
      meanings: [
        {
          english: 'to keep, guard',
          preposition: 'את',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
          note: 'In the sense “guard”, על is at least as common: שומר על הבית.',
        },
        {
          english: 'to look after, protect, guard',
          preposition: 'על',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
        },
        {
          english: 'to save, keep (for someone)',
          preposition: 'ל',
          fromRowIndex: 0,
          fromDefinitionIndices: [],
        },
      ],
    });
  });

  test('answers with the definitions each meaning is drawn from', async () => {
    const lomar: VerbMeaningsRequest = {
      word: 'לומר',
      pointed: 'לוֹמַר',
      meanings: [],
      dictionaryDefinitions: ['to say, tell', 'to intend', 'to mean'].map(unanswered),
      dictionaryPrepositions: [],
    };
    expect(await suggestVerbMeanings(lomar, fakeClaude(verbMeaningsAmar))).toEqual({
      meanings: [
        { english: 'to say', preposition: 'את', fromDefinitionIndices: [0] },
        { english: 'to tell (someone)', preposition: 'ל', fromDefinitionIndices: [0] },
        { english: 'to mean', preposition: 'את', fromDefinitionIndices: [2] },
        { english: 'to say about', preposition: 'על', fromDefinitionIndices: [0] },
        { english: '(literary) to intend', preposition: 'none', fromDefinitionIndices: [1] },
      ],
    });
  });

  test('answers with the definitions Claude combined, and a wording for each', async () => {
    const lashevet: VerbMeaningsRequest = {
      word: 'לשבת',
      pointed: 'לָשֶׁבֶת',
      meanings: [],
      dictionaryDefinitions: [
        'to sit, to be in a position with the torso upright and the legs supported',
        'to sit, to move into such a position',
        'to settle, to establish a residence',
      ].map(unanswered),
      dictionaryPrepositions: [],
    };
    const { meanings } = await suggestVerbMeanings(lashevet, fakeClaude(verbMeaningsYashav));
    expect(meanings[0]).toEqual({
      english: 'to sit, sit down',
      preposition: 'none',
      fromDefinitionIndices: [0, 1],
      separately: [
        { definitionIndex: 0, english: 'to be sitting' },
        { definitionIndex: 1, english: 'to sit down' },
      ],
      note: 'The seat often follows with על (“on”), as in ישבתי על הכיסא, but that only says where.',
    });
  });
});
