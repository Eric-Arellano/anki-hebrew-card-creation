// What Suggest meanings asks Claude about a verb, and how its answer is checked into the rows.
//
// Claude answers the whole list, and each of its meanings is a checkbox that acts at once, as
// Wiktionary's definitions do. A meaning drawn from one of the human's rows takes that row's place
// when checked, and unchecking it puts the row back: so Claude's edit, new preposition or split
// never leaves the original behind as a duplicate to find and remove. A split's parts take the
// row's place in Claude's order, and the row comes back once no part is checked.
// *Rejected: a Use these button over checkboxes that only mark what it takes, because then the
// section has two kinds of checkbox.*

import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import {
  blankMeaning,
  filledMeanings,
  holdsEnglish,
  holdsMeaning,
  type Meaning,
  type PrepositionChoice,
  withMeaningAdded,
} from '../meanings.ts';
import type { SuggestedVerbMeaning, VerbMeaningsRequest } from './requests.ts';

/** Why there is nothing to ask Claude for yet, or `undefined` once there is. */
export function verbMeaningsBlocker({
  word,
  meanings,
  dictionaryDefinitions,
}: VerbMeaningsRequest): string | undefined {
  if (word === '') return 'Type the verb first.';
  if (meanings.length === 0 && dictionaryDefinitions.length === 0) {
    return 'Pick the word’s Wiktionary entry, or type a meaning, first.';
  }
  return undefined;
}

export function verbMeaningsRequest(
  { word, pointed, meanings }: { word: string; pointed: string; meanings: Meaning[] },
  pickedEntry: DictionaryCandidate | undefined,
): VerbMeaningsRequest {
  // Every definition the editor lists, whatever the entry's part of speech, so the indices Claude's
  // answer gives into them line up with that list.
  const verb = pickedEntry?.partOfSpeech === 'verb' ? pickedEntry : undefined;
  return {
    word: word.trim(),
    pointed: pointed.trim(),
    meanings: filledMeanings(meanings).map(({ english, preposition }) =>
      preposition === undefined ? { english } : { english, preposition },
    ),
    dictionaryDefinitions: pickedEntry?.definitions ?? [],
    dictionaryPrepositions: verb?.verb.prepositions ?? [],
  };
}

/** What a suggested meaning does to the human's row it came from. */
export type VerbMeaningChange =
  | { kind: 'unchanged' }
  | {
      kind: 'newPreposition';
      /** The human's own choice, which Claude replaced. Absent where they had chosen none. */
      replaced?: PrepositionChoice;
    }
  | { kind: 'reworded'; original: string }
  | { kind: 'added' };

export type ProposedVerbMeaning = SuggestedVerbMeaning & { change: VerbMeaningChange };

/** Claude's answer, with what it points into as it was sent, since the rows move on after. */
export type VerbMeaningsAnswer = {
  /** The rows as sent, which each meaning's `fromRowIndex` points into. */
  rowsSent: readonly Meaning[];
  /** The definitions as sent, which each meaning's `fromDefinitionIndices` point into. */
  definitionsSent: readonly string[];
  proposed: readonly ProposedVerbMeaning[];
  /**
   * The indices of the rows sent that a checked meaning has taken the place of. Only these come
   * back on unchecking: a row the human edited after Claude answered stays put, so checking adds a
   * row beside it, and unchecking that row must not bring the original back as well.
   */
  rowsReplaced: readonly number[];
};

function changeFrom(
  rowsSent: readonly Meaning[],
  { english, preposition, fromRowIndex }: SuggestedVerbMeaning,
): VerbMeaningChange {
  const row = fromRowIndex === undefined ? undefined : rowsSent[fromRowIndex];
  if (row === undefined) return { kind: 'added' };
  if (row.english !== english) return { kind: 'reworded', original: row.english };
  if (row.preposition === preposition) return { kind: 'unchanged' };
  return row.preposition === undefined
    ? { kind: 'newPreposition' }
    : { kind: 'newPreposition', replaced: row.preposition };
}

export function verbMeaningsAnswer(
  { meanings: rowsSent, dictionaryDefinitions }: VerbMeaningsRequest,
  suggested: readonly SuggestedVerbMeaning[],
): VerbMeaningsAnswer {
  return {
    rowsSent,
    definitionsSent: dictionaryDefinitions,
    proposed: suggested.map((meaning) => ({ ...meaning, change: changeFrom(rowsSent, meaning) })),
    rowsReplaced: [],
  };
}

function rowHolds(row: Meaning, { english, preposition }: Meaning): boolean {
  return holdsEnglish(row, english) && row.preposition === preposition;
}

/** Whether some row holds the meaning's English and its preposition. */
export function holdsProposed(meanings: readonly Meaning[], meaning: Meaning): boolean {
  return meanings.some((row) => rowHolds(row, meaning));
}

/**
 * The definitions sent that none of Claude's meanings is drawn from, in order. One that Claude
 * merged into a meaning or split by preposition is in that meaning instead. So is one a meaning
 * holds word for word, which would otherwise be a second checkbox for the same row.
 */
export function definitionsLeftOut(answer: VerbMeaningsAnswer): string[] {
  const drawn = new Set(
    answer.proposed.flatMap(({ fromDefinitionIndices }) => fromDefinitionIndices),
  );
  return answer.definitionsSent.filter(
    (definition, index) => !drawn.has(index) && !holdsMeaning(answer.proposed, definition),
  );
}

function asRow({ english, preposition }: ProposedVerbMeaning): Meaning {
  return { english, preposition };
}

// The row sent that `meaning` was drawn from, and its index, if any.
function originalOf(answer: VerbMeaningsAnswer, { fromRowIndex }: ProposedVerbMeaning) {
  const row = fromRowIndex === undefined ? undefined : answer.rowsSent[fromRowIndex];
  return fromRowIndex === undefined || row === undefined ? undefined : { index: fromRowIndex, row };
}

// Whether `row` holds one of the meanings Claude drew from the row sent at `index`.
function holdsPartOf(answer: VerbMeaningsAnswer, index: number, row: Meaning): boolean {
  return answer.proposed.some((part) => part.fromRowIndex === index && rowHolds(row, part));
}

// Whether `row` holds any of Claude's meanings, so that a checkbox in Claude's list owns it. Claude
// can give two meanings the same English, as by splitting “to play” by preposition, and checking
// one must not take the other's row.
function holdsAnyProposed(answer: VerbMeaningsAnswer, row: Meaning): boolean {
  return answer.proposed.some((meaning) => rowHolds(row, meaning));
}

// Where the rows hold the row sent at `original.index`, or -1 once the human has edited it away or
// one of Claude's meanings holds it. Where two rows share its English, the one with its preposition.
function rowOfOriginal(
  meanings: readonly Meaning[],
  answer: VerbMeaningsAnswer,
  original: { index: number; row: Meaning },
): number {
  const candidates = meanings.flatMap((row, at) =>
    holdsEnglish(row, original.row.english) && !holdsAnyProposed(answer, row) ? [at] : [],
  );
  return (
    candidates.find((at) => meanings[at]?.preposition === original.row.preposition) ??
    candidates[0] ??
    -1
  );
}

type Toggled = { meanings: Meaning[]; answer: VerbMeaningsAnswer };

function withUnchecked(
  meanings: readonly Meaning[],
  answer: VerbMeaningsAnswer,
  meaning: ProposedVerbMeaning,
): Toggled {
  const at = meanings.findIndex((row) => rowHolds(row, meaning));
  const kept = meanings.filter((row) => !rowHolds(row, meaning));
  const original = originalOf(answer, meaning);
  if (
    original === undefined ||
    !answer.rowsReplaced.includes(original.index) ||
    kept.some((row) => holdsPartOf(answer, original.index, row))
  ) {
    return { meanings: kept.length === 0 ? [blankMeaning()] : kept, answer };
  }
  return {
    meanings: kept.toSpliced(at, 0, { ...original.row }),
    answer: {
      ...answer,
      rowsReplaced: answer.rowsReplaced.filter((index) => index !== original.index),
    },
  };
}

function withChecked(
  meanings: readonly Meaning[],
  answer: VerbMeaningsAnswer,
  meaning: ProposedVerbMeaning,
  index: number,
): Toggled {
  const original = originalOf(answer, meaning);
  if (original !== undefined) {
    const at = rowOfOriginal(meanings, answer, original);
    if (at !== -1) {
      return {
        meanings: meanings.with(at, asRow(meaning)),
        answer: { ...answer, rowsReplaced: [...answer.rowsReplaced, original.index] },
      };
    }
  }
  // A row with the same English and another preposition, or none, takes Claude's, unless another of
  // Claude's meanings holds it.
  const sameEnglishAt = meanings.findIndex(
    (row) => holdsEnglish(row, meaning.english) && !holdsAnyProposed(answer, row),
  );
  if (sameEnglishAt !== -1) {
    return { meanings: meanings.with(sameEnglishAt, asRow(meaning)), answer };
  }
  return { meanings: besideParts(meanings, answer, meaning, index), answer };
}

// Claude's meaning at `index` beside the parts of the same row already checked, in Claude's order,
// or else added.
function besideParts(
  meanings: readonly Meaning[],
  answer: VerbMeaningsAnswer,
  meaning: ProposedVerbMeaning,
  index: number,
): Meaning[] {
  if (meaning.fromRowIndex === undefined) return withMeaningAdded(meanings, asRow(meaning));
  const rowsOfParts = answer.proposed
    .map((part, at) => ({ at, row: meanings.findIndex((row) => rowHolds(row, part)), part }))
    .filter(({ part, row }) => part.fromRowIndex === meaning.fromRowIndex && row !== -1);
  const lastEarlier = rowsOfParts.findLast(({ at }) => at < index);
  if (lastEarlier !== undefined) return meanings.toSpliced(lastEarlier.row + 1, 0, asRow(meaning));
  const firstLater = rowsOfParts.find(({ at }) => at > index);
  if (firstLater !== undefined) return meanings.toSpliced(firstLater.row, 0, asRow(meaning));
  return withMeaningAdded(meanings, asRow(meaning));
}

/** The rows with Claude's meaning at `index` checked, if it was unchecked, or else unchecked. */
export function withProposedToggled(
  meanings: readonly Meaning[],
  answer: VerbMeaningsAnswer,
  index: number,
): Toggled {
  const meaning = answer.proposed[index];
  if (meaning === undefined) return { meanings: [...meanings], answer };
  return holdsProposed(meanings, meaning)
    ? withUnchecked(meanings, answer, meaning)
    : withChecked(meanings, answer, meaning, index);
}
