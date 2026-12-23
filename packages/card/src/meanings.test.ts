import { GOVERNED_PREPOSITIONS } from '@anki-hebrew/hebrew/preposition.ts';
import { describe, expect, test } from 'vitest';
import {
  combinedDefinitions,
  completeVerbMeanings,
  currentNote,
  filledMeanings,
  holdsMeaning,
  type Meaning,
  type MeaningLine,
  meaningsFromHtml,
  meaningsToAnkiFieldHtml,
  newFromClaude,
  type OfferedLine,
  prepositionLabel,
  separatedLines,
  startingMeanings,
  swappableWording,
  withDefinitionsOffered,
  withLineChecked,
  withLineMoved,
  withLineOffCard,
  withLineRestored,
  withLineSeparated,
  withLinesCombined,
  withWordingSwapped,
} from './meanings.ts';

const LISHMOR_HTML =
  '1. to keep, save <span class="prep"><bdi lang="he">אֶת</bdi></span>' +
  '<br>2. to guard, look after <span class="prep"><bdi lang="he">עַל</bdi></span>';

describe('meaningsToAnkiFieldHtml', () => {
  describe('for a meaning with no preposition chosen', () => {
    test('writes the English alone, escaped', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'fish & chips' }])).toBe('fish &amp; chips');
    });
  });

  describe('for a meaning that takes a preposition', () => {
    test('ends it in a pill of the pointed preposition', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'to help', preposition: 'ל' }])).toBe(
        'to help <span class="prep"><bdi lang="he">לְ־</bdi></span>',
      );
    });
  });

  describe('for a meaning that takes none', () => {
    test('ends it in an empty marker', () => {
      expect(meaningsToAnkiFieldHtml([{ english: 'to go', preposition: 'none' }])).toBe(
        'to go<span class="no-prep"></span>',
      );
    });
  });

  describe('for several meanings', () => {
    test('numbers them, each with its own preposition', () => {
      expect(
        meaningsToAnkiFieldHtml([
          { english: 'to keep, save', preposition: 'את' },
          { english: 'to guard, look after', preposition: 'על' },
        ]),
      ).toBe(LISHMOR_HTML);
    });
  });
});

describe('meaningsFromHtml', () => {
  test.each<[string, Meaning[]]>([
    ['one meaning with none', [{ english: 'to go', preposition: 'none' }]],
    ['one meaning with one', [{ english: 'to wait', preposition: 'ל' }]],
    [
      'several meanings',
      [
        { english: 'to talk with', preposition: 'עם' },
        { english: 'to talk about', preposition: 'על' },
        { english: 'to speak', preposition: 'none' },
      ],
    ],
    ['English with its own parentheses', [{ english: '(computing) to save', preposition: 'את' }]],
    ['a meaning with nothing chosen', [{ english: 'fish & chips' }]],
  ])('reads back %s as composition wrote it', (_, meanings) => {
    const [first, ...rest] = meanings;
    if (first === undefined) throw new Error('No meanings');
    expect(meaningsFromHtml(meaningsToAnkiFieldHtml([first, ...rest]))).toStrictEqual(meanings);
  });

  test.each(GOVERNED_PREPOSITIONS)('reads back %s', (preposition) => {
    expect(meaningsFromHtml(meaningsToAnkiFieldHtml([{ english: 'x', preposition }]))).toEqual([
      { english: 'x', preposition },
    ]);
  });

  describe('with a pill whose marks are in another order', () => {
    test('still reads its preposition', () => {
      // בּ then ְ, where NFC puts the sheva first.
      const html = 'to believe <span class="prep"><bdi lang="he">בְּ־</bdi></span>';
      expect(meaningsFromHtml(html)).toEqual([{ english: 'to believe', preposition: 'ב' }]);
    });
  });

  describe('with a pill no chip offers', () => {
    test('leaves it in the English, unchosen', () => {
      expect(
        meaningsFromHtml('to turn <span class="prep"><bdi lang="he">אֶל</bdi></span>'),
      ).toStrictEqual([{ english: 'to turn אֶל' }]);
    });
  });
});

describe('completeVerbMeanings', () => {
  describe('while a filled meaning’s preposition is unchosen', () => {
    test('returns nothing', () => {
      expect(
        completeVerbMeanings([{ english: 'to keep', preposition: 'את' }, { english: 'to guard' }]),
      ).toBeUndefined();
    });
  });

  describe('while every meaning is blank', () => {
    test('returns nothing', () => {
      expect(completeVerbMeanings([{ english: ' ', preposition: 'את' }])).toBeUndefined();
    });
  });
});

describe('prepositionLabel', () => {
  test('points a preposition', () => {
    expect(prepositionLabel('את')).toBe('אֶת');
  });

  test('names the choice of none', () => {
    expect(prepositionLabel('none')).toBe('None');
  });
});

// Wiktionary's definitions, as the dictionary gives them for חִכָּה, אָמַר and דַּבֵּר.
const TO_WAIT = 'to wait, wait for [with לְ־ ‘for’]';
const TO_SAY = 'to say, tell';
const TO_MEAN = 'to mean';
const SPEAK_IMPERATIVE = 'Masculine singular imperative of דיבר / דִּבֵּר (dibér)';

const STARTED = { checked: true, startedChecked: true } as const;

function offered(definition: string, line: Partial<OfferedLine> = {}): OfferedLine {
  return {
    english: definition,
    key: definition,
    definitions: [definition],
    checked: false,
    ...line,
  };
}

describe('filledMeanings', () => {
  test('leaves out blank rows and unchecked definitions, and what a definition was', () => {
    expect(
      filledMeanings([
        { english: ' to tell ' },
        { english: ' ' },
        offered(TO_SAY),
        offered(TO_MEAN, { checked: true, preposition: 'none' }),
      ]),
    ).toStrictEqual([{ english: 'to tell' }, { english: TO_MEAN, preposition: 'none' }]);
  });
});

describe('startingMeanings', () => {
  // Wiktionary's, for רחוב, לקח, צרפת, אבר, גולם and ארץ.
  test.each<[string, boolean]>([
    ['(Biblical) open square, market', false],
    ['(archaic) to take as a wife', false],
    ['(literary) pinion, wing', false],
    ['(Medieval, Modern Israeli) France', true],
    ['(colloquial) a fool, a clod, an oaf, an awkward person', true],
    ['(formal)Earth', true],
    ['to take (last or expend an amount of time)', true],
  ])('with “%s” beside an everyday meaning: %s', (meaning, expected) => {
    expect(startingMeanings(['street', meaning]).has(meaning)).toBe(expected);
  });

  test('is every meaning where all are rare', () => {
    const rare = ['(Biblical) darling, beloved', '(archaic) friend'];
    expect([...startingMeanings(rare)]).toEqual(rare);
  });
});

describe('withDefinitionsOffered', () => {
  test('starts all but the rare senses checked, in place of a blank row', () => {
    const wife = '(archaic) to take as a wife';
    expect(withDefinitionsOffered([{ english: '' }], [TO_SAY, wife, TO_MEAN])).toEqual([
      offered(TO_SAY, STARTED),
      offered(wife),
      offered(TO_MEAN, STARTED),
    ]);
  });

  test('keeps the blank row where there is no definition', () => {
    expect(withDefinitionsOffered([{ english: '' }], [])).toEqual([{ english: '' }]);
  });

  test('adds each definition no line holds, once, unchecked beside a typed meaning', () => {
    expect(withDefinitionsOffered([{ english: TO_SAY }], [TO_SAY, TO_MEAN, TO_MEAN])).toEqual([
      { english: TO_SAY },
      offered(TO_MEAN),
    ]);
  });

  test('keeps a preposition chosen before the pick only for an only definition', () => {
    const blank = { english: '', preposition: 'ל' as const };
    expect(withDefinitionsOffered([blank], [TO_WAIT])).toEqual([
      offered(TO_WAIT, { ...STARTED, preposition: 'ל' }),
    ]);
    expect(withDefinitionsOffered([blank], [TO_SAY, TO_MEAN])).toEqual([
      offered(TO_SAY, STARTED),
      offered(TO_MEAN, STARTED),
    ]);
  });
});

describe('withLineChecked', () => {
  test('checks the line where it is, leaving a blank row the learner added', () => {
    const line = offered(TO_WAIT, { preposition: 'ל' });
    expect(withLineChecked([line, { english: '' }], line)).toEqual([
      offered(TO_WAIT, { checked: true, preposition: 'ל' }),
      { english: '' },
    ]);
  });
});

describe('withLineOffCard', () => {
  test('removes a line the learner typed', () => {
    const typed = { english: 'to tell' };
    expect(withLineOffCard([typed, { english: TO_MEAN }], typed)).toEqual([{ english: TO_MEAN }]);
  });

  test('unchecks a definition, keeping its edits, and that the learner did so', () => {
    const edits = { english: 'to say', preposition: 'ל' } as const;
    const edited = offered(TO_SAY, { ...edits, ...STARTED });
    const [unchecked] = withLineOffCard([edited], edited) as [OfferedLine];
    expect(unchecked).toStrictEqual(offered(TO_SAY, edits));
    expect(withLineChecked([unchecked], unchecked)).toStrictEqual([
      offered(TO_SAY, { ...edits, checked: true }),
    ]);
  });

  test("gives an emptied definition Wiktionary's wording back", () => {
    const emptied = offered(TO_SAY, { english: ' ', checked: true });
    expect(withLineOffCard([{ english: 'to tell' }, emptied], emptied)).toEqual([
      { english: 'to tell' },
      offered(TO_SAY),
    ]);
  });

  test("gives a line emptied since a swap Wiktionary's wording back, not Claude's", () => {
    const emptied = { ...swap({ ...toSay, checked: true }), english: '' };
    expect(withLineOffCard([emptied], emptied)[0]).toEqual(swap(toSay));
  });

  test('adds no blank row while there is a line to check', () => {
    const only = offered(TO_SAY, { checked: true });
    expect(withLineOffCard([only, offered(TO_MEAN)], only)).toEqual([
      offered(TO_SAY),
      offered(TO_MEAN),
    ]);
  });

  test('leaves a blank row in place of the last line', () => {
    const typed = { english: 'to tell' };
    expect(withLineOffCard([typed], typed)).toEqual([{ english: '' }]);
  });
});

describe('withLineMoved', () => {
  const first = { english: 'to tell' };
  const between = offered(TO_SAY);
  const last = offered(TO_MEAN, { checked: true });

  test('trades places with the next line on the card, past an unchecked one', () => {
    expect(withLineMoved([first, between, last], last, -1)).toEqual([last, between, first]);
  });

  test('makes the order of both the learner’s choice', () => {
    const lines = [offered(TO_SAY, STARTED), offered(TO_MEAN, STARTED)] as const;
    expect(withLineMoved(lines, lines[1], -1)).toStrictEqual([
      offered(TO_MEAN, { checked: true }),
      offered(TO_SAY, { checked: true }),
    ]);
  });

  test('changes nothing at the end of the card', () => {
    expect(withLineMoved([first, last, between], last, 1)).toEqual([first, last, between]);
  });
});

describe('withLineRestored', () => {
  const held = offered(TO_SAY, { english: 'to say', checked: true });

  test('checks its definition again, as Anki holds it, where it is still offered', () => {
    expect(withLineRestored([{ english: 'to tell' }, offered(TO_SAY)], held, 0)).toEqual([
      held,
      { english: 'to tell' },
    ]);
  });

  test('adds a typed line once its entry is no longer picked', () => {
    expect(withLineRestored([{ english: 'to tell' }], held, 1)).toStrictEqual([
      { english: 'to tell' },
      { english: 'to say' },
    ]);
  });

  test('counts its place among the lines on the card', () => {
    const lines = [offered(TO_MEAN), { english: 'to tell' }, { english: 'to order' }];
    expect(withLineRestored(lines, { english: 'to say' }, 1)).toEqual([
      offered(TO_MEAN),
      { english: 'to tell' },
      { english: 'to say' },
      { english: 'to order' },
    ]);
  });
});

// As Claude made two lines of “to say, tell”.
const toSay = offered(TO_SAY, {
  english: 'to say',
  claude: { english: 'to say' },
  otherWording: { source: 'wiktionary', english: TO_SAY },
});
const toTell: OfferedLine = {
  ...toSay,
  key: 'to tell (someone) ל',
  english: 'to tell (someone)',
  claude: { english: 'to tell (someone)' },
};

describe('withWordingSwapped', () => {
  test('swaps the English alone, leaving the preposition, the check and the other lines', () => {
    const line: OfferedLine = { ...toSay, preposition: 'את', checked: true };
    expect(withWordingSwapped([line, toTell], line)).toEqual([
      { ...line, english: TO_SAY, otherWording: { source: 'claude', english: 'to say' } },
      toTell,
    ]);
  });

  test('keeps the edits to each wording', () => {
    const line: OfferedLine = {
      ...toSay,
      english: 'to say aloud',
      otherWording: { source: 'wiktionary', english: 'to say, tell, utter' },
    };
    const swapped = swap(line);
    expect(swapped.english).toBe('to say, tell, utter');
    expect(swap(swapped)).toEqual(line);
  });

  test('gives an emptied wording back as it was offered', () => {
    const swapped = swap({ ...toSay, english: ' ' });
    expect(swapped.otherWording).toEqual({ source: 'claude', english: 'to say' });
    expect(swap({ ...swapped, english: '' })).toEqual(toSay);
  });

  test('changes nothing without another wording', () => {
    expect(swap(offered(TO_SAY))).toEqual(offered(TO_SAY));
  });
});

function swap(line: OfferedLine): OfferedLine {
  return withWordingSwapped([line], line)[0] as OfferedLine;
}

describe('swappableWording', () => {
  const wiktionarys = { source: 'wiktionary', english: TO_SAY, isEdited: false };

  test('is offered under the first line Claude made of a definition', () => {
    expect(swappableWording([toSay, toTell], toSay)).toEqual(wiktionarys);
    expect(swappableWording([toSay, toTell], toTell)).toBeUndefined();
    expect(swappableWording([toTell, toSay], toTell)).toEqual(wiktionarys);
  });

  test('stays under the line that has Wiktionary’s wording, wherever it moves', () => {
    const swapped = swap(toSay);
    expect(swappableWording([toTell, swapped], toTell)).toBeUndefined();
    expect(swappableWording([toTell, swapped], swapped)).toEqual({
      source: 'claude',
      english: 'to say',
      isEdited: false,
    });
  });

  test('isn’t offered beside a line whose Wiktionary wording Claude kept', () => {
    const kept = offered(TO_SAY, { claude: { english: TO_SAY } });
    expect(swappableWording([toTell, kept], toTell)).toBeUndefined();
    expect(swappableWording([toTell, kept], kept)).toBeUndefined();
  });

  test('is offered though the learner’s own wording of the definition comes first', () => {
    const edited = offered(TO_SAY, { english: 'to say aloud', checked: true, claude: {} });
    expect(swappableWording([edited, toTell], toTell)).toEqual(wiktionarys);
  });

  test('says when the learner edited it', () => {
    const line = swap({ ...toSay, english: 'to say aloud' });
    expect(swappableWording([line], line)).toEqual({
      source: 'claude',
      english: 'to say aloud',
      isEdited: true,
    });
  });
});

describe('combinedDefinitions', () => {
  const combined = offered(TO_SAY, {
    english: 'to say, mean',
    definitions: [TO_SAY, TO_MEAN],
    claude: { english: 'to say, mean' },
  });

  test('is every definition Claude combined, under the first line it made of them', () => {
    const second = { ...combined, key: 'to mean ל' };
    expect(combinedDefinitions([combined, second], combined)).toEqual([TO_SAY, TO_MEAN]);
    expect(combinedDefinitions([combined, second], second)).toEqual([]);
  });

  test.each<[string, MeaningLine]>([
    ['of one definition', toSay],
    ['the learner typed', { english: 'to say' }],
  ])('is nothing for a line %s', (_, line) => {
    expect(combinedDefinitions([line], line)).toEqual([]);
  });
});

describe('separating a line that combines definitions', () => {
  // As Claude combined them in `tests/fixtures/claude/verb-meanings-yashav.json`.
  const BE_SITTING = 'to sit, to be in a position with the torso upright and the legs supported';
  const SIT_DOWN = 'to sit, to move into such a position';

  function part(definition: string, english: string): OfferedLine {
    return {
      ...offered(definition, { key: `${BE_SITTING} ${definition}`, english, claude: { english } }),
      otherWording: { source: 'wiktionary', english: definition },
    };
  }

  const toSit = offered(BE_SITTING, {
    english: 'to sit, sit down',
    preposition: 'none',
    definitions: [BE_SITTING, SIT_DOWN],
    checked: true,
    startedChecked: true,
    claude: { english: 'to sit, sit down' },
    parts: [part(BE_SITTING, 'to be sitting'), part(SIT_DOWN, 'to sit down')],
  });
  const { parts: _, ...combinedAs } = toSit;
  const typed: MeaningLine = { english: 'to dwell', preposition: 'ב' };

  function separate(line: OfferedLine = toSit): [OfferedLine, OfferedLine] {
    return withLineSeparated([line], line) as [OfferedLine, OfferedLine];
  }

  describe('withLineSeparated', () => {
    test('puts a line for each in its place, with its preposition and its check', () => {
      const separated = { preposition: 'none', checked: true, startedChecked: true, combinedAs };
      expect(withLineSeparated([typed, toSit], toSit)).toEqual([
        typed,
        { ...part(BE_SITTING, 'to be sitting'), ...separated },
        { ...part(SIT_DOWN, 'to sit down'), ...separated },
      ]);
    });

    test('leaves each unchecked, if the line was', () => {
      const [unchecked] = withLineOffCard([toSit], toSit) as [OfferedLine];
      expect(separate(unchecked).map(({ checked }) => checked)).toEqual([false, false]);
    });

    test('repeats Claude’s disagreement, but not its words', () => {
      const note = { preposition: 'none', instead: 'על', text: 'The seat follows על.' } as const;
      const noted = { ...toSit, claude: { ...toSit.claude, note } };
      expect(separate(noted).map(({ claude }) => claude?.note)).toEqual([
        note,
        { preposition: 'none', instead: 'על' },
      ]);
      const { instead: _, ...remark } = note;
      const remarked = { ...toSit, claude: { ...toSit.claude, note: remark } };
      expect(separate(remarked).map(({ claude }) => claude?.note)).toEqual([remark, undefined]);
    });

    test('changes nothing for a line that combines none', () => {
      expect(withLineSeparated([typed], typed)).toEqual([typed]);
    });
  });

  describe('separatedLines', () => {
    const [first, second] = separate();

    test('is all of them, in either order, while they are next to each other', () => {
      expect(separatedLines([typed, first, second], second)).toEqual([first, second]);
      expect(separatedLines([second, first, typed], second)).toEqual([second, first]);
    });

    test('is none once another line is between them', () => {
      expect(separatedLines([first, typed, second], first)).toEqual([]);
    });

    test('is none for a line that wasn’t separated', () => {
      expect(separatedLines([typed, first, second], typed)).toEqual([]);
      expect(separatedLines([toSit], toSit)).toEqual([]);
    });
  });

  describe('withLinesCombined', () => {
    test('gives back the line as it was', () => {
      const [first, second] = separate();
      expect(withLinesCombined([typed, first, second], second)).toEqual([typed, toSit]);
    });

    test('keeps the edits to each line for the next time it is separated', () => {
      const [first, second] = separate();
      const edited = { ...second, english: 'to take a seat' };
      const [combined] = withLinesCombined([first, edited], first) as [OfferedLine];
      expect(separate(combined)).toEqual([first, edited]);
    });

    test('leaves Claude’s words under only the first line, once their order has changed', () => {
      const note = { preposition: 'none', text: 'The seat follows על.' } as const;
      const [first, second] = separate({ ...toSit, claude: { ...toSit.claude, note } });
      const [combined] = withLinesCombined([second, first], second) as [OfferedLine];
      expect(separate(combined).map(({ english, claude }) => [english, claude?.note])).toEqual([
        ['to sit down', note],
        ['to be sitting', undefined],
      ]);
    });

    test('is on the card if any of them was, as the learner’s choice if one was', () => {
      const [first, second] = separate();
      const { startedChecked: _, ...chosen } = first;
      const off = { ...second, checked: false };
      const { startedChecked: __, ...toSitChosen } = toSit;
      expect(withLinesCombined([chosen, second], chosen)).toEqual([toSitChosen]);
      expect(withLinesCombined([first, off], first)[0]?.checked).toBe(true);
      expect(withLinesCombined([{ ...first, checked: false }, off], off)[0]?.checked).toBe(false);
    });

    test('takes a preposition they agree on, and otherwise keeps its own', () => {
      const [first, second] = separate().map(
        (line): OfferedLine => ({
          ...line,
          preposition: 'על',
        }),
      ) as [OfferedLine, OfferedLine];
      expect(withLinesCombined([first, second], first)[0]?.preposition).toBe('על');
      const { preposition: _, ...unchosen } = second;
      expect(withLinesCombined([first, unchosen], first)[0]?.preposition).toBe('none');
    });

    test('changes nothing for a line that wasn’t separated', () => {
      expect(withLinesCombined([typed], typed)).toEqual([typed]);
    });
  });
});

describe('newFromClaude', () => {
  test('is a meaning Claude added, from no definition', () => {
    const toOrder = offered(TO_SAY, { definitions: [], claude: { english: TO_SAY } });
    expect(newFromClaude([toOrder], toOrder)).toEqual({ from: [] });
  });

  test('is each line Claude split from a definition, but the one that offers its wording', () => {
    expect(newFromClaude([toSay, toTell], toTell)).toEqual({ from: [TO_SAY] });
    expect(newFromClaude([toSay, toTell], toSay)).toBeUndefined();
  });

  test.each<[string, MeaningLine]>([
    ['the learner typed', { english: 'to say', claude: {} }],
    ['Claude hasn’t reworded', offered(TO_SAY, { claude: {} })],
  ])('is nothing for a line %s', (_, line) => {
    expect(newFromClaude([line], line)).toBeUndefined();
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

describe('holdsMeaning', () => {
  test('ignores the spaces around a row', () => {
    expect(holdsMeaning([{ english: `  ${TO_SAY} ` }], TO_SAY)).toBe(true);
  });

  test('compares the Hebrew in a meaning after NFC', () => {
    // דִּבֵּר with each dagesh before its vowel, the order NFC reverses.
    const typed = 'Masculine singular imperative of דיבר / ד\u05BC\u05B4ב\u05BC\u05B5ר (dibér)';
    expect(holdsMeaning([{ english: typed }], SPEAK_IMPERATIVE)).toBe(true);
  });

  test('tells an edited row from the meaning', () => {
    expect(holdsMeaning([{ english: 'to say' }], TO_SAY)).toBe(false);
  });
});
