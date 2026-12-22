import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { describe, expect, test } from 'vitest';
import { draftFromNote } from './from-note.ts';
import { type CardInputsDraft, emptyInputsDraft } from './inputs.ts';
import { prefillBlanks, prefillDraft, stillSpellsEntry } from './prefill.ts';

// As the lookup answers for the fixture dictionary.
const kelev: DictionaryCandidate = {
  id: 1,
  title: 'כלב',
  pointed: 'כֶּלֶב',
  wiktionaryPartOfSpeech: 'noun',
  definitions: ['dog'],
  roots: [],
  alternatives: [],
  partOfSpeech: 'noun',
  noun: {
    gender: { gender: 'm', pluralOnly: false },
    plurals: ['כְּלָבִים'],
    feminineSingulars: ['כַּלְבָּה'],
    femininePlurals: ['כְּלָבוֹת'],
  },
};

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
    prepositions: [],
  },
};

// As the lookup answers for the fixture dictionary's `דובר`.
const dubar: DictionaryCandidate = {
  id: 53,
  title: 'דובר',
  pointed: 'דֻּבַּר',
  wiktionaryPartOfSpeech: 'verb',
  definitions: ['to be spoken'],
  roots: ['ד־ב־ר'],
  alternatives: [],
  partOfSpeech: 'verb',
  verb: {
    binyan: "pu'al",
    infinitives: [],
    presents: ['מְדֻבָּר'],
    futures: ['יְדֻבַּר'],
    prepositions: [],
  },
};

const gadol: DictionaryCandidate = {
  id: 52,
  title: 'גדול',
  pointed: 'גָּדוֹל',
  wiktionaryPartOfSpeech: 'adj',
  definitions: ['big, large'],
  roots: ['ג־ד־ל'],
  alternatives: [],
  partOfSpeech: 'adjective',
  adjective: {
    feminineSingulars: ['גְּדוֹלָה'],
    masculinePlurals: ['גְּדוֹלִים'],
    femininePlurals: ['גְּדוֹלוֹת'],
  },
};

const kelevNoun = {
  gender: 'm',
  pluralOnly: false,
  plural: 'כְּלָבִים',
  feminine: 'כַּלְבָּה',
  femininePlural: 'כְּלָבוֹת',
} as const;

// What the human typed before picking.
const typed: CardInputsDraft = {
  ...emptyInputsDraft(),
  word: 'כלבים',
  meanings: [{ english: 'dog' }],
};

describe('prefillDraft', () => {
  describe('for a noun', () => {
    test('fills the word, its gender and its forms, and keeps the meaning', () => {
      expect(prefillDraft(typed, kelev)).toEqual({
        draft: {
          word: 'כלב',
          wordPointed: 'כֶּלֶב',
          meanings: [{ english: 'dog' }],
          partOfSpeech: 'noun',
          root: '',
          noun: kelevNoun,
          verb: typed.verb,
          adjective: typed.adjective,
        },
        choices: {},
      });
    });

    describe('with two plurals', () => {
      test('leaves the plural blank and offers both', () => {
        const { draft, choices } = prefillDraft(typed, {
          ...kelev,
          noun: { ...kelev.noun, plurals: ['שָׁנִים', 'שָׁנוֹת'] },
        });
        expect(draft.noun.plural).toBe('');
        expect(choices).toEqual({ plural: ['שָׁנִים', 'שָׁנוֹת'] });
      });
    });

    describe('with a root', () => {
      test('fills it', () => {
        expect(prefillDraft(typed, { ...kelev, roots: ['כ־ל־ב'] }).draft.root).toBe('כ־ל־ב');
      });
    });

    describe('with two roots, like a blend', () => {
      test('leaves the root blank and offers both', () => {
        const roots = ['ק־ו־ל', 'ר־ו־ם'];
        const { draft, choices } = prefillDraft(typed, { ...kelev, roots });
        expect(draft.root).toBe('');
        expect(choices).toEqual({ root: roots });
      });
    });

    describe('without a root', () => {
      test('clears the root typed before', () => {
        expect(prefillDraft({ ...typed, root: 'כ־ל־ב' }, kelev).draft.root).toBe('');
      });
    });

    describe('without a gender the deck has', () => {
      test('leaves the gender unchosen and the forms blank', () => {
        expect(
          prefillDraft(typed, {
            ...kelev,
            noun: { gender: undefined, plurals: [], feminineSingulars: [], femininePlurals: [] },
          }).draft.noun,
        ).toEqual({
          gender: undefined,
          pluralOnly: false,
          plural: '',
          feminine: '',
          femininePlural: '',
        });
      });
    });

    describe('that is only plural', () => {
      test('checks only plural', () => {
        expect(
          prefillDraft(typed, {
            ...kelev,
            noun: { ...kelev.noun, gender: { gender: 'm', pluralOnly: true } },
          }).draft.noun,
        ).toEqual({ ...kelevNoun, pluralOnly: true });
      });
    });

    describe('with two feminines and two feminine plurals', () => {
      test('leaves both blank and offers each pair', () => {
        const feminineSingulars = ['חֲתוּלָה', 'חֲתֻלָּה'];
        const femininePlurals = ['חֲתוּלוֹת', 'חֲתֻלּוֹת'];
        const { draft, choices } = prefillDraft(typed, {
          ...kelev,
          noun: { ...kelev.noun, feminineSingulars, femininePlurals },
        });
        expect([draft.noun.feminine, draft.noun.femininePlural]).toEqual(['', '']);
        expect(choices).toEqual({ feminine: feminineSingulars, femininePlural: femininePlurals });
      });
    });

    describe('without a pointed spelling', () => {
      test('leaves the pointed word blank', () => {
        expect(prefillDraft(typed, { ...kelev, pointed: undefined }).draft.wordPointed).toBe('');
      });
    });
  });

  describe('for a verb', () => {
    test('fills the infinitive, binyan, forms and root, and keeps the prepositions chosen', () => {
      const draft = {
        ...typed,
        meanings: [{ english: 'to speak', preposition: 'עם' as const }],
      };
      expect(prefillDraft(draft, diber)).toEqual({
        draft: {
          ...draft,
          meanings: [
            ...draft.meanings,
            {
              english: 'to speak (say words)',
              key: 'to speak (say words)',
              definitions: ['to speak (say words)'],
              checked: false,
            },
          ],
          word: 'לדבר',
          wordPointed: 'לְדַבֵּר',
          partOfSpeech: 'verb',
          root: 'ד־ב־ר',
          verb: {
            binyan: "pi'el",
            past: 'דִּבֵּר',
            unpointedPast: 'דיבר',
            present: 'מְדַבֵּר',
            future: 'יְדַבֵּר',
          },
        },
        choices: {},
      });
    });

    describe('with two infinitives', () => {
      test('leaves both spellings blank and offers both infinitives', () => {
        const infinitives = [
          { pointed: 'לַחֲדֹר', unpointed: 'לחדור' },
          { pointed: 'לַחְדֹּר', unpointed: 'לחדור' },
        ];
        const { draft, choices } = prefillDraft(typed, {
          ...diber,
          verb: { ...diber.verb, infinitives },
        });
        expect([draft.word, draft.wordPointed]).toEqual(['', '']);
        expect(choices).toEqual({ infinitives });
      });
    });

    describe('without an infinitive the dictionary gives', () => {
      test('leaves both spellings blank, and fills the past', () => {
        const { draft } = prefillDraft(typed, {
          ...diber,
          verb: { ...diber.verb, infinitives: [] },
        });
        expect([draft.word, draft.wordPointed, draft.verb.unpointedPast]).toEqual(['', '', 'דיבר']);
      });
    });

    describe("in pu'al, which has no infinitive", () => {
      test('fills the word with its past, and no second past', () => {
        expect(prefillDraft(typed, dubar)).toEqual({
          draft: {
            ...typed,
            meanings: [
              ...typed.meanings,
              {
                english: 'to be spoken',
                key: 'to be spoken',
                definitions: ['to be spoken'],
                checked: false,
              },
            ],
            word: 'דובר',
            wordPointed: 'דֻּבַּר',
            partOfSpeech: 'verb',
            root: 'ד־ב־ר',
            verb: {
              binyan: "pu'al",
              past: 'דֻּבַּר',
              unpointedPast: '',
              present: 'מְדֻבָּר',
              future: 'יְדֻבַּר',
            },
          },
          choices: {},
        });
      });
    });

    describe('with an infinitive the dictionary gives only pointed', () => {
      test('leaves the unpointed word blank', () => {
        const { draft } = prefillDraft(typed, {
          ...diber,
          verb: { ...diber.verb, infinitives: [{ pointed: 'לְדַבֵּר' }] },
        });
        expect([draft.word, draft.wordPointed]).toEqual(['', 'לְדַבֵּר']);
      });

      test('keeps the spelling typed, if it is this infinitive', () => {
        const { draft } = prefillDraft(
          { ...typed, word: 'לטייל ' },
          { ...diber, verb: { ...diber.verb, infinitives: [{ pointed: 'לְטַיֵּל' }] } },
        );
        expect([draft.word, draft.wordPointed]).toEqual(['לטייל', 'לְטַיֵּל']);
      });
    });

    describe('with a binyan the deck lacks', () => {
      test('unchooses the binyan chosen', () => {
        const draft = { ...typed, verb: { ...typed.verb, binyan: "pi'el" as const } };
        expect(
          prefillDraft(draft, { ...diber, verb: { ...diber.verb, binyan: undefined } }).draft.verb
            .binyan,
        ).toBeUndefined();
      });
    });

    describe('with two presents and two futures', () => {
      test('leaves each blank and offers both', () => {
        const presents = ['מֵנִיחַ', 'מַנִּיחַ'];
        const futures = ['יָנִיחַ', 'יַנִּיחַ'];
        const { draft, choices } = prefillDraft(typed, {
          ...diber,
          verb: { ...diber.verb, presents, futures },
        });
        expect(draft.verb).toMatchObject({ present: '', future: '' });
        expect(choices).toEqual({ present: presents, future: futures });
      });
    });

    describe('without a pointed lemma or a conjugation table', () => {
      test('leaves every form blank', () => {
        const { draft } = prefillDraft(typed, {
          ...diber,
          pointed: undefined,
          verb: { ...diber.verb, presents: [], futures: [] },
        });
        expect(draft.verb).toMatchObject({ past: '', present: '', future: '' });
      });
    });

    describe('with two roots', () => {
      test('leaves the root blank and offers both', () => {
        const { draft, choices } = prefillDraft(typed, { ...diber, roots: ['ד־ב־ר', 'ד־ב־ב'] });
        expect(draft.root).toBe('');
        expect(choices).toEqual({ root: ['ד־ב־ר', 'ד־ב־ב'] });
      });
    });
  });

  describe('for an adjective', () => {
    test('fills the word and its forms, and keeps the meaning', () => {
      expect(prefillDraft(typed, gadol)).toEqual({
        draft: {
          ...typed,
          meanings: [
            ...typed.meanings,
            {
              english: 'big, large',
              key: 'big, large',
              definitions: ['big, large'],
              checked: false,
            },
          ],
          word: 'גדול',
          wordPointed: 'גָּדוֹל',
          partOfSpeech: 'adjective',
          root: 'ג־ד־ל',
          adjective: {
            feminine: 'גְּדוֹלָה',
            masculinePlural: 'גְּדוֹלִים',
            femininePlural: 'גְּדוֹלוֹת',
          },
        },
        choices: {},
      });
    });

    describe('with two masculine plurals', () => {
      test('leaves that form blank and offers both', () => {
        const masculinePlurals = ['יִשְׂרְאֵלִים', 'יִשְׂרְאֵלִיִּים'];
        const { draft, choices } = prefillDraft(typed, {
          ...gadol,
          adjective: { ...gadol.adjective, masculinePlurals },
        });
        expect(draft.adjective.masculinePlural).toBe('');
        expect(choices).toEqual({ masculinePlural: masculinePlurals });
      });
    });

    describe('with two roots', () => {
      test('leaves the root blank and offers both', () => {
        const roots = ['ג־ד־ל', 'ג־ד־ד'];
        const { draft, choices } = prefillDraft(typed, { ...gadol, roots });
        expect(draft.root).toBe('');
        expect(choices).toEqual({ root: roots });
      });
    });

    describe('without forms', () => {
      test('leaves them blank', () => {
        expect(
          prefillDraft(typed, {
            ...gadol,
            adjective: { feminineSingulars: [], masculinePlurals: [], femininePlurals: [] },
          }).draft.adjective,
        ).toEqual({ feminine: '', masculinePlural: '', femininePlural: '' });
      });
    });
  });

  describe('with one definition', () => {
    test('checks it in place of the blank meaning', () => {
      const blank = { ...typed, meanings: [{ english: ' ' }] };
      expect(prefillDraft(blank, kelev).draft.meanings).toEqual([
        { english: 'dog', key: 'dog', definitions: ['dog'], checked: true },
      ]);
    });

    test('offers it, unchecked, beside a meaning typed before', () => {
      const ownWords = { ...typed, meanings: [{ english: '' }, { english: 'hound' }] };
      expect(prefillDraft(ownWords, kelev).draft.meanings).toEqual([
        { english: 'hound' },
        { english: 'dog', key: 'dog', definitions: ['dog'], checked: false },
        { english: '' },
      ]);
    });

    test("keeps a blank verb meaning's preposition", () => {
      const blank = { ...typed, meanings: [{ english: '', preposition: 'על' as const }] };
      expect(prefillDraft(blank, diber).draft.meanings).toEqual([
        {
          english: 'to speak (say words)',
          preposition: 'על',
          key: 'to speak (say words)',
          definitions: ['to speak (say words)'],
          checked: true,
        },
      ]);
    });
  });

  describe('with several definitions', () => {
    test('offers each, unchecked', () => {
      const blank = emptyInputsDraft();
      const meanings = prefillDraft(blank, { ...kelev, definitions: ['dog', 'hound'] }).draft
        .meanings;
      expect(meanings).toEqual([
        { english: 'dog', key: 'dog', definitions: ['dog'], checked: false },
        { english: 'hound', key: 'hound', definitions: ['hound'], checked: false },
        ...blank.meanings,
      ]);
    });
  });

  describe('for another part of speech', () => {
    test.each([
      ['name', 'other', 'כלב', 'כָּלֵב'],
      ['adv', 'adverb', 'מהר', 'מַהֵר'],
      ['prep', 'preposition', 'חוץ מ־', 'חוּץ מִ־'],
      ['intj', 'phrase', 'תודה', 'תּוֹדָה'],
    ] as const)(
      'fills only the word of a %s, as %s',
      (wiktionaryPartOfSpeech, partOfSpeech, title, pointed) => {
        expect(
          prefillDraft(typed, {
            id: 2,
            title,
            pointed,
            wiktionaryPartOfSpeech,
            definitions: [],
            roots: [],
            alternatives: [],
            partOfSpeech,
          }),
        ).toEqual({
          draft: { ...typed, word: title, wordPointed: pointed, partOfSpeech },
          choices: {},
        });
      },
    );
  });
});

describe('prefillBlanks', () => {
  // The deck's כלב note, which holds every form the entry gives but no part of speech.
  const held = draftFromNote(realNote('כלב')).inputs;

  test('fills only what the note leaves blank', () => {
    const blankPlural = { ...held, noun: { ...held.noun, plural: '' } };
    expect(prefillBlanks(blankPlural, kelev)).toEqual({
      draft: { ...held, partOfSpeech: 'noun' },
      choices: {},
    });
  });

  test("keeps what the note holds, offering the entry's value where it differs", () => {
    const oldFormat = { ...held, wordPointed: '(ms) כֶּלֶב', root: 'כ־ל־ב' };
    expect(prefillBlanks(oldFormat, kelev)).toEqual({
      draft: { ...oldFormat, partOfSpeech: 'noun' },
      choices: { wordPointed: ['כֶּלֶב'] },
    });
  });

  test("keeps the part of speech, gender and word the note holds, offering the entry's", () => {
    const note = {
      ...held,
      word: 'כלבים',
      partOfSpeech: 'adjective' as const,
      noun: { ...held.noun, gender: 'f' as const, pluralOnly: true },
    };
    expect(prefillBlanks(note, kelev)).toEqual({
      draft: note,
      choices: { word: ['כלב'], partOfSpeech: ['noun'], gender: ['m'] },
    });
  });

  test("keeps the note's meanings, offering a definition they lack", () => {
    expect(prefillBlanks(held, { ...kelev, definitions: ['dog', 'hound'] }).draft.meanings).toEqual(
      [
        ...held.meanings,
        { english: 'hound', key: 'hound', definitions: ['hound'], checked: false },
      ],
    );
  });

  test('fills the meaning a note leaves blank', () => {
    const blankMeaning = { ...held, meanings: [{ english: '' }] };
    expect(prefillBlanks(blankMeaning, kelev).draft.meanings).toEqual([
      { english: 'dog', key: 'dog', definitions: ['dog'], checked: true },
    ]);
  });

  describe('with two plurals', () => {
    test("keeps the note's plural and offers both", () => {
      const plurals = ['שָׁנִים', 'שָׁנוֹת'];
      const { draft, choices } = prefillBlanks(held, {
        ...kelev,
        noun: { ...kelev.noun, plurals },
      });
      expect(draft.noun.plural).toBe('כְּלָבִים');
      expect(choices).toEqual({ plural: plurals });
    });
  });

  describe('for a verb filed under its past', () => {
    test('keeps the word, and offers the infinitive', () => {
      const past = { ...emptyInputsDraft(), word: 'דיבר', wordPointed: 'דִּבֵּר' };
      const { draft, choices } = prefillBlanks(past, diber);
      expect([draft.word, draft.wordPointed, draft.verb.past]).toEqual(['דיבר', 'דִּבֵּר', 'דִּבֵּר']);
      expect(choices).toEqual({ infinitives: diber.verb.infinitives });
    });

    test("keeps the note's past, offering the entry's", () => {
      const note = {
        ...emptyInputsDraft(),
        word: 'לדבר',
        verb: { ...emptyInputsDraft().verb, unpointedPast: 'אמר' },
      };
      const { draft, choices } = prefillBlanks(note, diber);
      expect(draft.verb.unpointedPast).toBe('אמר');
      expect(choices.unpointedPast).toEqual(['דיבר']);
    });

    test("keeps the note's binyan, offering the entry's", () => {
      const note = {
        ...emptyInputsDraft(),
        word: 'לדבר',
        verb: { ...emptyInputsDraft().verb, binyan: "pa'al" as const },
      };
      const { draft, choices } = prefillBlanks(note, diber);
      expect(draft.verb.binyan).toBe("pa'al");
      expect(choices.binyan).toEqual(["pi'el"]);
    });
  });
  describe("in pu'al", () => {
    test("keeps the note's word, offering the entry's past as the word", () => {
      const note = { ...emptyInputsDraft(), word: 'דבר', wordPointed: 'דֻּבַּר' };
      const { draft, choices } = prefillBlanks(note, dubar);
      expect([draft.word, draft.wordPointed]).toEqual(['דבר', 'דֻּבַּר']);
      expect(choices).toEqual({ word: ['דובר'] });
    });
  });
});

describe('stillSpellsEntry', () => {
  test.each([
    ['אווירון', 'אוירון', true],
    ['שלחן', 'שולחן', true],
    ['כל', 'כלב', false],
    ['חתול', 'כלב', false],
    ['ל', '', true],
  ])('answers %s typed over %j with %s', (word, filledWord, expected) => {
    expect(stillSpellsEntry(word, filledWord)).toBe(expected);
  });
});
