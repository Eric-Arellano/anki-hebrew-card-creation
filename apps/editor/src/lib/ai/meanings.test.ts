import { PARTS_OF_SPEECH } from '@anki-hebrew/anki/note-type.ts';
import type { DefinitionAsked, MeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import meaningsAmar from '@anki-hebrew/tests/fixtures/claude/meanings-amar.json' with {
  type: 'json',
};
import meaningsKelev from '@anki-hebrew/tests/fixtures/claude/meanings-kelev.json' with {
  type: 'json',
};
import meaningsLishmor from '@anki-hebrew/tests/fixtures/claude/meanings-lishmor.json' with {
  type: 'json',
};
import meaningsYashav from '@anki-hebrew/tests/fixtures/claude/meanings-yashav.json' with {
  type: 'json',
};
import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { VERB_MEANING_PREPOSITION_HELP } from '#lib/field-help.ts';
import { meaningsPrompt, suggestMeanings, toMeaningSuggestions } from './meanings.ts';

// As the dictionary has שָׁמַר.
const lishmor: MeaningsRequest = {
  partOfSpeech: 'verb',
  word: 'לשמור',
  pointed: 'לִשְׁמֹר',
  meanings: [{ english: 'to keep, guard' }],
  dictionaryDefinitions: ['to guard', '(by extension) to keep', '(computing) to save'].map(
    unanswered,
  ),
  dictionaryPrepositions: [],
};

const kelev: MeaningsRequest = {
  partOfSpeech: 'noun',
  word: 'כלב',
  pointed: 'כֶּלֶב',
  meanings: [{ english: 'dog' }],
  dictionaryDefinitions: realEntry('כלב', 'noun').definitions.map(unanswered),
  dictionaryPrepositions: [],
};

type AnswerLine = Parameters<typeof toMeaningSuggestions>[0]['meanings'][number];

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

describe('meaningsPrompt', () => {
  test('sends the verb, its niqqud, the dictionary’s definitions and the learner’s lines', () => {
    expect(meaningsPrompt(lishmor).user).toBe(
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
    const { user } = meaningsPrompt({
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

  // After a change you meant, `pnpm --filter @anki-hebrew/editor test lib/ai/meanings -u` rewrites it.
  test('gives Claude the whole of its rules for a verb', async () => {
    await expect(`${meaningsPrompt(lishmor).system}\n`).toMatchFileSnapshot(
      './meanings.verb-prompt.txt',
    );
  });

  test('gives the help the learner reads', () => {
    const { system } = meaningsPrompt(lishmor);
    expect(system).toContain(VERB_MEANING_PREPOSITION_HELP.lead);
    for (const line of VERB_MEANING_PREPOSITION_HELP.cases) expect(system).toContain(`- ${line}`);
  });

  describe('with a word that isn’t a verb', () => {
    const others = PARTS_OF_SPEECH.filter((partOfSpeech) => partOfSpeech !== 'verb');

    test('names its part of speech, and lists the learner’s lines without a preposition', () => {
      expect(meaningsPrompt(kelev).user).toBe(
        [
          'Noun: כלב',
          'With niqqud: כֶּלֶב',
          'Dictionary definitions:',
          ...kelev.dictionaryDefinitions.map(({ english }, index) => `${index + 1}. ${english}`),
          'The learner’s lines:',
          '1. dog',
        ].join('\n'),
      );
    });

    test.each(others)('gives Claude none of a verb’s rules, for %s', (partOfSpeech) => {
      const { system } = meaningsPrompt({ ...kelev, partOfSpeech });
      expect(system).not.toMatch(/\bverbs?\b|“to [a-z]|\p{Script=Hebrew}|`note`|undefined/u);
      if (partOfSpeech !== 'preposition') expect(system).not.toMatch(/preposition/);
    });

    test.each(others)('asks for no preposition or note, for %s', (partOfSpeech) => {
      const { schema } = meaningsPrompt({ ...kelev, partOfSpeech });
      expect(JSON.stringify(z.toJSONSchema(schema))).not.toMatch(/preposition|note/);
    });
  });

  describe('with the dictionary’s prepositions', () => {
    test('names them for the whole verb', () => {
      const { user } = meaningsPrompt({ ...lishmor, dictionaryPrepositions: ['ל'] });
      expect(user).toContain(
        'Prepositions the dictionary names for the verb, though not for which meaning: ל',
      );
    });
  });

  describe('with nothing but the verb and a line', () => {
    test('leaves out the niqqud and the meanings', () => {
      const { user } = meaningsPrompt({ ...lishmor, pointed: ' ', dictionaryDefinitions: [] });
      expect(user).toBe('Verb: לשמור\nThe learner’s lines:\n1. to keep, guard [not chosen]');
    });
  });

  describe('with no lines yet', () => {
    test('says so', () => {
      expect(meaningsPrompt({ ...lishmor, meanings: [] }).user).toMatch(
        /\nThe learner has written no lines yet\.$/,
      );
    });
  });
});

describe('toMeaningSuggestions', () => {
  test('turns Claude’s numbers into indices from 0, and trims what it keeps', () => {
    expect(
      toMeaningSuggestions(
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

  describe('an answer with no prepositions', () => {
    test('is meanings with none', () => {
      const { preposition: _, note: __, ...dog } = answerLine({ definitions: [1], english: 'dog' });
      expect(toMeaningSuggestions({ meanings: [dog] }, kelev).meanings).toEqual([
        { english: 'dog', fromDefinitionIndices: [0] },
      ]);
    });
  });

  describe('a `from` that names none of the rows', () => {
    test.each([0, 2])('is a meaning Claude added, for %i', (from) => {
      expect(toMeaningSuggestions({ meanings: [answerLine({ from })] }, lishmor).meanings).toEqual([
        { english: 'to keep', preposition: 'את', fromDefinitionIndices: [] },
      ]);
    });
  });

  describe('definitions that name none of the dictionary’s, or one twice', () => {
    test('leaves them out', () => {
      expect(
        toMeaningSuggestions({ meanings: [answerLine({ definitions: [0, 2, 4, 2] })] }, lishmor)
          .meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [1] }]);
    });
  });

  describe('a covered definition', () => {
    const covered: MeaningsRequest = {
      ...lishmor,
      dictionaryDefinitions: [
        { english: 'to guard', isCovered: true },
        { english: '(by extension) to keep', isCovered: false },
      ],
    };

    test('is left out, with a meaning drawn from nothing else', () => {
      expect(
        toMeaningSuggestions(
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
        toMeaningSuggestions({ meanings: [answerLine({ from: 1, definitions: [2] })] }, lishmor)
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
        toMeaningSuggestions(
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
        toMeaningSuggestions({ meanings: [answerLine({ definitions: [2], separately })] }, lishmor)
          .meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [1] }]);
    });
  });

  describe('a meaning that repeats an earlier one’s English and preposition', () => {
    test('folds into the earlier one, which is drawn from the definitions of both', () => {
      expect(
        toMeaningSuggestions(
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
        toMeaningSuggestions(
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
        toMeaningSuggestions({ meanings: [answerLine({ english })] }, lishmor).meanings,
      ).toEqual([]);
    });
  });

  describe('a note that fails a guard', () => {
    test('leaves it off', () => {
      expect(
        toMeaningSuggestions({ meanings: [answerLine({ note: 'a <b>bold</b> note' })] }, lishmor)
          .meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitionIndices: [] }]);
    });
  });
});

describe('suggestMeanings', () => {
  test('answers with Claude’s meanings of a row, each pointing at it', async () => {
    // As the reply was captured, with no entry picked.
    const withoutEntry: MeaningsRequest = { ...lishmor, dictionaryDefinitions: [] };
    expect(await suggestMeanings(withoutEntry, fakeClaude(meaningsLishmor))).toEqual({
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
    const lomar: MeaningsRequest = {
      partOfSpeech: 'verb',
      word: 'לומר',
      pointed: 'לוֹמַר',
      meanings: [],
      dictionaryDefinitions: ['to say, tell', 'to intend', 'to mean'].map(unanswered),
      dictionaryPrepositions: [],
    };
    expect(await suggestMeanings(lomar, fakeClaude(meaningsAmar))).toEqual({
      meanings: [
        { english: 'to say', preposition: 'את', fromDefinitionIndices: [0] },
        { english: 'to tell (someone)', preposition: 'ל', fromDefinitionIndices: [0] },
        { english: 'to mean', preposition: 'את', fromDefinitionIndices: [2] },
        { english: 'to say about', preposition: 'על', fromDefinitionIndices: [0] },
        { english: '(literary) to intend', preposition: 'none', fromDefinitionIndices: [1] },
      ],
    });
  });

  test('answers with a noun’s meanings, which have no preposition', async () => {
    const asCaptured: MeaningsRequest = { ...kelev, meanings: [] };
    expect(await suggestMeanings(asCaptured, fakeClaude(meaningsKelev))).toEqual({
      meanings: [
        { english: 'dog', fromDefinitionIndices: [0] },
        { english: '(derogatory) scoundrel, bastard', fromDefinitionIndices: [1] },
      ],
    });
  });

  test('answers with the definitions Claude combined, and a wording for each', async () => {
    const lashevet: MeaningsRequest = {
      partOfSpeech: 'verb',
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
    const { meanings } = await suggestMeanings(lashevet, fakeClaude(meaningsYashav));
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
