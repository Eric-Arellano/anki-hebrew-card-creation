import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import { fakeClaude } from '@anki-hebrew/claude/testing/fake-claude.ts';
import verbMeaningsAmar from '@anki-hebrew/tests/fixtures/claude/verb-meanings-amar.json' with {
  type: 'json',
};
import verbMeaningsLishmor from '@anki-hebrew/tests/fixtures/claude/verb-meanings-lishmor.json' with {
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
  dictionaryDefinitions: ['to guard', '(by extension) to keep', '(computing) to save'],
  dictionaryPrepositions: [],
};

type AnswerLine = Parameters<typeof toVerbMeaningSuggestions>[0]['meanings'][number];

function answerLine(line: Partial<AnswerLine> = {}): AnswerLine {
  return {
    from: null,
    definitions: [],
    english: 'to keep',
    preposition: 'את',
    note: null,
    ...line,
  };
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
            answerLine({ from: 1, definitions: [3, 2], english: ' to keep ', note: ' ok ' }),
          ],
        },
        lishmor,
      ),
    ).toEqual({
      meanings: [
        {
          english: 'to keep',
          preposition: 'את',
          fromIndex: 0,
          fromDefinitions: [2, 1],
          note: 'ok',
        },
      ],
    });
  });

  describe('a `from` that names none of the lines', () => {
    test.each([0, 2])('is a meaning Claude added, for %i', (from) => {
      expect(
        toVerbMeaningSuggestions({ meanings: [answerLine({ from })] }, lishmor).meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitions: [] }]);
    });
  });

  describe('definitions that name none of the dictionary’s, or one twice', () => {
    test('leaves them out', () => {
      expect(
        toVerbMeaningSuggestions({ meanings: [answerLine({ definitions: [0, 2, 4, 2] })] }, lishmor)
          .meanings,
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitions: [1] }]);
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
      ).toEqual([{ english: 'to keep', preposition: 'את', fromDefinitions: [] }]);
    });
  });
});

describe('suggestVerbMeanings', () => {
  test('answers with Claude’s meanings, each pointing at the line it keeps', async () => {
    const messages = fakeClaude(verbMeaningsLishmor);
    expect(await suggestVerbMeanings(lishmor, messages)).toEqual({
      meanings: [
        {
          english: 'to keep, guard',
          preposition: 'את',
          fromIndex: 0,
          fromDefinitions: [],
          note: 'In the sense of guarding or protecting, על is as common.',
        },
        { english: 'to look after, protect', preposition: 'על', fromDefinitions: [] },
      ],
    });
  });

  test('answers with the definitions each meaning is drawn from', async () => {
    const lomar: VerbMeaningsRequest = {
      word: 'לומר',
      pointed: 'לוֹמַר',
      meanings: [],
      dictionaryDefinitions: ['to say, tell', 'to intend', 'to mean'],
      dictionaryPrepositions: [],
    };
    expect(await suggestVerbMeanings(lomar, fakeClaude(verbMeaningsAmar))).toEqual({
      meanings: [
        { english: 'to say', preposition: 'את', fromDefinitions: [0] },
        { english: 'to tell (someone)', preposition: 'ל', fromDefinitions: [0] },
      ],
    });
  });
});
