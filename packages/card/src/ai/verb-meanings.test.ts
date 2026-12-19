import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import type { Meaning } from '../meanings.ts';
import type { SuggestedVerbMeaning } from './requests.ts';
import {
  definitionsLeftOut,
  holdsProposed,
  type VerbMeaningChange,
  type VerbMeaningsAnswer,
  verbMeaningsAnswer,
  verbMeaningsBlocker,
  verbMeaningsRequest,
  withProposedToggled,
} from './verb-meanings.ts';

// As the lookup answers for the fixture dictionary.
const diber: DictionaryCandidate = {
  id: 30,
  title: 'דיבר',
  pointed: 'דִּבֵּר',
  wiktionaryPartOfSpeech: 'verb',
  definitions: ['to speak (say words)'],
  roots: ['ד־ב־ר'],
  alternatives: [],
  partOfSpeech: 'verb',
  verb: {
    binyan: "pi'el",
    infinitives: [{ pointed: 'לְדַבֵּר', unpointed: 'לדבר' }],
    presents: ['מְדַבֵּר'],
    futures: ['יְדַבֵּר'],
    prepositions: ['עם'],
  },
};

const kelev: DictionaryCandidate = {
  id: 1,
  title: 'כלב',
  pointed: 'כֶּלֶב',
  wiktionaryPartOfSpeech: 'noun',
  definitions: ['dog'],
  roots: [],
  alternatives: [],
  partOfSpeech: 'noun',
  noun: { gender: undefined, plurals: [], feminineSingulars: [], femininePlurals: [] },
};

const toTalk: Meaning = { english: 'to talk' };
const toTalkWith: SuggestedVerbMeaning = {
  english: 'to talk with',
  preposition: 'עם',
  fromRowIndex: 0,
  fromDefinitionIndices: [],
};
const toTalkAbout: SuggestedVerbMeaning = {
  english: 'to talk about',
  preposition: 'על',
  fromRowIndex: 0,
  fromDefinitionIndices: [],
};
const toSpeak: SuggestedVerbMeaning = {
  english: 'to speak (a language)',
  preposition: 'none',
  fromDefinitionIndices: [],
};

// Claude's answer to `rowsSent` and the picked entry's `definitions`, as `verbMeaningsAnswer` keeps it.
function answerTo(
  rowsSent: readonly Meaning[],
  suggested: readonly SuggestedVerbMeaning[],
  definitions: readonly string[] = [],
): VerbMeaningsAnswer {
  return verbMeaningsAnswer(
    {
      word: 'לדבר',
      pointed: '',
      meanings: [...rowsSent],
      dictionaryDefinitions: [...definitions],
      dictionaryPrepositions: [],
    },
    suggested,
  );
}

describe('verbMeaningsRequest', () => {
  test('sends the filled meanings, trimmed, and the picked verb’s definitions and prepositions', () => {
    expect(
      verbMeaningsRequest(
        {
          word: ' לדבר ',
          pointed: 'לְדַבֵּר ',
          meanings: [{ english: ' to talk ', preposition: 'עם' }, { english: ' ' }, toTalk],
        },
        diber,
      ),
    ).toEqual({
      word: 'לדבר',
      pointed: 'לְדַבֵּר',
      meanings: [{ english: 'to talk', preposition: 'עם' }, { english: 'to talk' }],
      dictionaryDefinitions: ['to speak (say words)'],
      dictionaryPrepositions: ['עם'],
    });
  });

  describe('with an entry that isn’t a verb', () => {
    test('sends its definitions, as the editor lists them, but no prepositions', () => {
      const request = verbMeaningsRequest({ word: 'כלב', pointed: '', meanings: [] }, kelev);
      expect(request.dictionaryDefinitions).toEqual(['dog']);
      expect(request.dictionaryPrepositions).toEqual([]);
    });
  });

  describe('with no entry', () => {
    test('sends no definitions or prepositions', () => {
      const request = verbMeaningsRequest({ word: 'לדבר', pointed: '', meanings: [] }, undefined);
      expect(request.dictionaryDefinitions).toEqual([]);
      expect(request.dictionaryPrepositions).toEqual([]);
    });
  });
});

describe('verbMeaningsBlocker', () => {
  const request = verbMeaningsRequest({ word: 'לדבר', pointed: '', meanings: [toTalk] }, undefined);

  test('needs the verb', () => {
    expect(verbMeaningsBlocker({ ...request, word: '' })).toBe('Type the verb first.');
  });

  test('needs a meaning or the dictionary’s definitions', () => {
    expect(verbMeaningsBlocker({ ...request, meanings: [] })).toBe(
      'Pick the word’s Wiktionary entry, or type a meaning, first.',
    );
    expect(
      verbMeaningsBlocker({ ...request, meanings: [], dictionaryDefinitions: ['to speak'] }),
    ).toBeUndefined();
    expect(verbMeaningsBlocker(request)).toBeUndefined();
  });
});

describe('verbMeaningsAnswer', () => {
  test.each<[string, Meaning, SuggestedVerbMeaning, VerbMeaningChange]>([
    [
      'the same line, with the same preposition',
      { english: 'to talk', preposition: 'עם' },
      { english: 'to talk', preposition: 'עם', fromRowIndex: 0, fromDefinitionIndices: [] },
      { kind: 'unchanged' },
    ],
    [
      'the line given a preposition',
      toTalk,
      { english: 'to talk', preposition: 'עם', fromRowIndex: 0, fromDefinitionIndices: [] },
      { kind: 'newPreposition' },
    ],
    [
      'the line given another preposition than the one chosen',
      { english: 'to help', preposition: 'את' },
      { english: 'to help', preposition: 'ל', fromRowIndex: 0, fromDefinitionIndices: [] },
      { kind: 'newPreposition', replaced: 'את' },
    ],
    ['the line in other words', toTalk, toTalkWith, { kind: 'reworded', original: 'to talk' }],
    ['a meaning from no line', toTalk, toSpeak, { kind: 'added' }],
  ])('says what each meaning does, for %s', (_, line, suggested, change) => {
    const request = verbMeaningsRequest({ word: 'לדבר', pointed: '', meanings: [line] }, diber);
    expect(verbMeaningsAnswer(request, [suggested])).toEqual({
      rowsSent: [line],
      definitionsSent: ['to speak (say words)'],
      proposed: [{ ...suggested, change }],
      rowsReplaced: [],
    });
  });
});

describe('holdsProposed', () => {
  const toKeep: Meaning = { english: 'to keep', preposition: 'את' };

  test('holds a meaning some row holds with its preposition', () => {
    expect(holdsProposed([{ english: ' to keep ', preposition: 'את' }], toKeep)).toBe(true);
  });

  test('tells a row with another preposition, or none chosen', () => {
    expect(holdsProposed([{ english: 'to keep', preposition: 'על' }], toKeep)).toBe(false);
    expect(holdsProposed([{ english: 'to keep' }], toKeep)).toBe(false);
  });
});

describe('definitionsLeftOut', () => {
  // Wiktionary's definitions of עָבַד, and Claude's meanings of לַעֲבֹד from them in a trial of the
  // prompt on 2026-12-19.
  const definitions = [
    'to work, labor',
    'to work, operate, function',
    'to work on, convince, improve',
    'to worship',
    'to dupe, deceive, trick, bullshit, mess with, be played [with עַל (ál) ‘on’]',
  ];
  const answer = answerTo(
    [],
    [
      { english: 'to work, function', preposition: 'none', fromDefinitionIndices: [0, 1] },
      { english: 'to work on', preposition: 'על', fromDefinitionIndices: [2] },
    ],
    definitions,
  );

  test('is each definition sent no meaning is drawn from, leaving out those merged into one', () => {
    expect(definitionsLeftOut(answer)).toEqual([definitions[3], definitions[4]]);
  });

  test('is none when every definition is drawn from, as by a split', () => {
    const split = answerTo(
      [],
      [
        { english: 'to say', preposition: 'את', fromDefinitionIndices: [0] },
        { english: 'to tell (someone)', preposition: 'ל', fromDefinitionIndices: [0] },
      ],
      ['to say, tell'],
    );
    expect(definitionsLeftOut(split)).toEqual([]);
  });

  test('is none when no definitions were sent', () => {
    expect(definitionsLeftOut(answerTo([{ english: 'to work' }], []))).toEqual([]);
  });

  describe('with a meaning that holds a definition word for word', () => {
    test('leaves the definition out, though Claude names none, since one row would check both', () => {
      const unnamed = answerTo(
        [],
        [{ english: 'to read', preposition: 'את', fromDefinitionIndices: [] }],
        ['to read', 'to call', 'to crow'],
      );
      expect(definitionsLeftOut(unnamed)).toEqual(['to call', 'to crow']);
    });
  });
});

// Toggles Claude's meanings at `indices` in turn, as clicks would, and answers with the rows.
function toggled(meanings: readonly Meaning[], answer: VerbMeaningsAnswer, ...indices: number[]) {
  return indices.reduce(
    (state, index) => withProposedToggled(state.meanings, state.answer, index),
    { meanings: [...meanings], answer },
  ).meanings;
}

describe('withProposedToggled', () => {
  describe('for a line Claude keeps as it was', () => {
    const rowsSent: Meaning[] = [{ english: 'to talk', preposition: 'עם' }];
    const answer = answerTo(rowsSent, [
      { english: 'to talk', preposition: 'עם', fromRowIndex: 0, fromDefinitionIndices: [] },
    ]);

    test('is checked from the start, and unchecking removes the row', () => {
      expect(holdsProposed(rowsSent, { english: 'to talk', preposition: 'עם' })).toBe(true);
      expect(toggled(rowsSent, answer, 0)).toEqual([{ english: '' }]);
    });
  });

  describe('for an edited line', () => {
    // Wiktionary's definition of רָצָה, as a row holds it once checked there.
    const rowsSent: Meaning[] = [{ english: 'To want.' }, { english: 'to wish', preposition: 'ל' }];
    const answer = answerTo(rowsSent, [
      { english: 'to want', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [0] },
    ]);

    test('takes the row’s place when checked, and puts it back when unchecked', () => {
      expect(toggled(rowsSent, answer, 0)).toEqual([
        { english: 'to want', preposition: 'את' },
        { english: 'to wish', preposition: 'ל' },
      ]);
      expect(toggled(rowsSent, answer, 0, 0)).toEqual(rowsSent);
    });
  });

  describe('for a new preposition', () => {
    const rowsSent: Meaning[] = [{ english: 'to help', preposition: 'את' }];
    const answer = answerTo(rowsSent, [
      { english: 'to help', preposition: 'ל', fromRowIndex: 0, fromDefinitionIndices: [] },
    ]);

    test('sets it on the row when checked, and puts the human’s back when unchecked', () => {
      expect(toggled(rowsSent, answer, 0)).toEqual([{ english: 'to help', preposition: 'ל' }]);
      expect(toggled(rowsSent, answer, 0, 0)).toEqual(rowsSent);
    });
  });

  describe('for a split line', () => {
    // As Claude split it, in `tests/fixtures/claude/verb-meanings-lishmor.json`.
    const rowsSent: Meaning[] = [
      { english: 'to keep, guard' },
      { english: 'to save', preposition: 'את' },
    ];
    const answer = answerTo(rowsSent, [
      { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
      {
        english: 'to guard, look after',
        preposition: 'על',
        fromRowIndex: 0,
        fromDefinitionIndices: [],
      },
      { english: 'to save', preposition: 'את', fromRowIndex: 1, fromDefinitionIndices: [] },
    ]);
    const toKeep: Meaning = { english: 'to keep', preposition: 'את' };
    const toGuard: Meaning = { english: 'to guard, look after', preposition: 'על' };
    const toSave: Meaning = { english: 'to save', preposition: 'את' };

    test('puts each part in the row’s place, in Claude’s order, whichever is checked first', () => {
      expect(toggled(rowsSent, answer, 1)).toEqual([toGuard, toSave]);
      expect(toggled(rowsSent, answer, 1, 0)).toEqual([toKeep, toGuard, toSave]);
      expect(toggled(rowsSent, answer, 0)).toEqual([toKeep, toSave]);
      expect(toggled(rowsSent, answer, 0, 1)).toEqual([toKeep, toGuard, toSave]);
    });

    test('puts the row back only once no part is checked', () => {
      expect(toggled(rowsSent, answer, 0, 1, 0)).toEqual([toGuard, toSave]);
      expect(toggled(rowsSent, answer, 0, 1, 0, 1)).toEqual(rowsSent);
    });
  });

  describe('for a row edited after Claude answered', () => {
    const rowsSent: Meaning[] = [{ english: 'to keep, guard' }];
    const answer = answerTo(rowsSent, [
      { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
    ]);
    const edited: Meaning[] = [{ english: 'to guard' }];

    test('adds a row beside it, and unchecking removes only the row added', () => {
      expect(toggled(edited, answer, 0)).toEqual([
        { english: 'to guard' },
        { english: 'to keep', preposition: 'את' },
      ]);
      expect(toggled(edited, answer, 0, 0)).toEqual(edited);
    });
  });

  describe('for a row with the same English and no preposition', () => {
    const rowsSent: Meaning[] = [{ english: 'to keep, guard' }];
    const answer = answerTo(rowsSent, [
      { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
    ]);

    test('gives that row the preposition, rather than adding the English again', () => {
      expect(toggled([{ english: 'to keep' }], answer, 0)).toEqual([
        { english: 'to keep', preposition: 'את' },
      ]);
    });
  });

  describe('for a meaning Claude added', () => {
    const rows: Meaning[] = [{ english: 'to talk', preposition: 'עם' }, { english: '' }];
    const answer = answerTo(rows.slice(0, 1), [toSpeak]);

    test('fills the first blank row when checked, and removes it when unchecked', () => {
      expect(toggled(rows, answer, 0)).toEqual([
        { english: 'to talk', preposition: 'עם' },
        { english: 'to speak (a language)', preposition: 'none' },
      ]);
      expect(toggled(rows, answer, 0, 0)).toEqual([{ english: 'to talk', preposition: 'עם' }]);
    });

    test('adds others in the order checked, not Claude’s', () => {
      const two = answerTo(
        [],
        [toSpeak, toTalkWith].map(({ fromRowIndex, ...rest }) => rest),
      );
      expect(toggled([{ english: '' }], two, 1, 0)).toEqual([
        { english: 'to talk with', preposition: 'עם' },
        { english: 'to speak (a language)', preposition: 'none' },
      ]);
    });
  });

  describe('for rows moved after Claude answered', () => {
    // Wiktionary's definition of רָצָה, as a row holds it once checked there.
    const rowsSent: Meaning[] = [{ english: 'To want.' }, { english: 'to wish', preposition: 'ל' }];
    const answer = answerTo(rowsSent, [
      { english: 'to want', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [0] },
    ]);
    const moved: Meaning[] = [{ english: 'to wish', preposition: 'ל' }, { english: 'To want.' }];

    test('finds the row sent by its English, wherever it moved, and puts it back there', () => {
      expect(toggled(moved, answer, 0)).toEqual([
        { english: 'to wish', preposition: 'ל' },
        { english: 'to want', preposition: 'את' },
      ]);
      expect(toggled(moved, answer, 0, 0)).toEqual(moved);
    });
  });

  describe('for a split part moved before the next is checked', () => {
    const rowsSent: Meaning[] = [
      { english: 'to talk' },
      { english: 'to sleep', preposition: 'none' },
    ];
    const answer = answerTo(rowsSent, [toTalkWith, toTalkAbout]);

    test('puts the next part after the moved one, and the row back where the last part was', () => {
      const checkedThenMoved: Meaning[] = [
        { english: 'to sleep', preposition: 'none' },
        { english: 'to talk with', preposition: 'עם' },
      ];
      const { answer: afterFirst } = withProposedToggled(rowsSent, answer, 0);
      expect(toggled(checkedThenMoved, afterFirst, 1)).toEqual([
        { english: 'to sleep', preposition: 'none' },
        { english: 'to talk with', preposition: 'עם' },
        { english: 'to talk about', preposition: 'על' },
      ]);
      expect(toggled(checkedThenMoved, afterFirst, 1, 0, 1)).toEqual([
        { english: 'to sleep', preposition: 'none' },
        { english: 'to talk' },
      ]);
    });
  });

  describe('for a split whose parts share their English', () => {
    // As Claude split שחק's “to play” by preposition in a trial of the prompt on 2026-12-19.
    const rowsSent: Meaning[] = [{ english: 'to play' }];
    const answer = answerTo(rowsSent, [
      { english: 'to play', preposition: 'ב', fromRowIndex: 0, fromDefinitionIndices: [] },
      { english: 'to play', preposition: 'עם', fromRowIndex: 0, fromDefinitionIndices: [] },
    ]);

    test('keeps each part checked, rather than one taking the other’s row', () => {
      expect(toggled(rowsSent, answer, 0, 1)).toEqual([
        { english: 'to play', preposition: 'ב' },
        { english: 'to play', preposition: 'עם' },
      ]);
      expect(toggled(rowsSent, answer, 0, 1, 0, 1)).toEqual(rowsSent);
    });
  });

  describe('for meanings Claude added that share their English', () => {
    const answer = answerTo(
      [],
      [
        { english: 'to tell', preposition: 'את', fromDefinitionIndices: [0] },
        { english: 'to tell', preposition: 'ל', fromDefinitionIndices: [0] },
      ],
    );

    test('adds a row for each, rather than one taking the other’s row', () => {
      expect(toggled([{ english: '' }], answer, 0, 1)).toEqual([
        { english: 'to tell', preposition: 'את' },
        { english: 'to tell', preposition: 'ל' },
      ]);
    });
  });

  describe('for two rows sent with the same English', () => {
    const rowsSent: Meaning[] = [
      { english: 'to look', preposition: 'ב' },
      { english: 'to look', preposition: 'על' },
    ];
    const answer = answerTo(rowsSent, [
      { english: 'to look', preposition: 'ב', fromRowIndex: 0, fromDefinitionIndices: [] },
      { english: 'to look after', preposition: 'על', fromRowIndex: 1, fromDefinitionIndices: [] },
    ]);

    test('takes the place of the row the meaning came from, by its preposition', () => {
      expect(toggled(rowsSent, answer, 1)).toEqual([
        { english: 'to look', preposition: 'ב' },
        { english: 'to look after', preposition: 'על' },
      ]);
      expect(toggled(rowsSent, answer, 1, 1)).toEqual(rowsSent);
    });
  });
});
