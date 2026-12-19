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

/** Claude's answer, with the rows as they were sent, which each meaning's `fromRowIndex` points into. */
export type VerbMeaningsAnswer = {
  asked: readonly Meaning[];
  proposed: readonly ProposedVerbMeaning[];
  /**
   * The indices of the rows sent that a checked meaning has taken the place of. Only these come
   * back on unchecking: a row the human edited after Claude answered stays put, so checking adds a
   * row beside it, and unchecking that row must not bring the original back as well.
   */
  replaced: readonly number[];
};

function changeFrom(
  asked: readonly Meaning[],
  { english, preposition, fromRowIndex }: SuggestedVerbMeaning,
): VerbMeaningChange {
  const row = fromRowIndex === undefined ? undefined : asked[fromRowIndex];
  if (row === undefined) return { kind: 'added' };
  if (row.english !== english) return { kind: 'reworded', original: row.english };
  if (row.preposition === preposition) return { kind: 'unchanged' };
  return row.preposition === undefined
    ? { kind: 'newPreposition' }
    : { kind: 'newPreposition', replaced: row.preposition };
}

export function verbMeaningsAnswer(
  asked: readonly Meaning[],
  suggested: readonly SuggestedVerbMeaning[],
): VerbMeaningsAnswer {
  return {
    asked,
    proposed: suggested.map((meaning) => ({ ...meaning, change: changeFrom(asked, meaning) })),
    replaced: [],
  };
}

function isRow(row: Meaning, { english, preposition }: Meaning): boolean {
  return holdsEnglish(row, english) && row.preposition === preposition;
}

/** Whether some row holds the meaning's English and its preposition. */
export function holdsProposed(meanings: readonly Meaning[], meaning: Meaning): boolean {
  return meanings.some((row) => isRow(row, meaning));
}

/**
 * The picked entry's `definitions` that none of Claude's meanings is drawn from, in order. One that
 * Claude merged into a meaning or split by preposition is in that meaning instead.
 */
export function definitionsLeftOut(
  answer: VerbMeaningsAnswer,
  definitions: readonly string[],
): string[] {
  const drawn = new Set(
    answer.proposed.flatMap(({ fromDefinitionIndices }) => fromDefinitionIndices),
  );
  return definitions.filter((_, index) => !drawn.has(index));
}

function asRow({ english, preposition }: ProposedVerbMeaning): Meaning {
  return { english, preposition };
}

// The row sent that `meaning` was drawn from, and its index, if any.
function originalOf(answer: VerbMeaningsAnswer, { fromRowIndex }: ProposedVerbMeaning) {
  const row = fromRowIndex === undefined ? undefined : answer.asked[fromRowIndex];
  return fromRowIndex === undefined || row === undefined ? undefined : { index: fromRowIndex, row };
}

// Whether `row` holds one of the meanings Claude drew from the row sent at `index`.
function holdsPartOf(answer: VerbMeaningsAnswer, index: number, row: Meaning): boolean {
  return answer.proposed.some((part) => part.fromRowIndex === index && isRow(row, part));
}

type Toggled = { meanings: Meaning[]; answer: VerbMeaningsAnswer };

function withUnchecked(
  meanings: readonly Meaning[],
  answer: VerbMeaningsAnswer,
  meaning: ProposedVerbMeaning,
): Toggled {
  const at = meanings.findIndex((row) => isRow(row, meaning));
  const kept = meanings.filter((row) => !isRow(row, meaning));
  const original = originalOf(answer, meaning);
  if (
    original === undefined ||
    !answer.replaced.includes(original.index) ||
    kept.some((row) => holdsPartOf(answer, original.index, row))
  ) {
    return { meanings: kept.length === 0 ? [blankMeaning()] : kept, answer };
  }
  return {
    meanings: kept.toSpliced(at, 0, { ...original.row }),
    answer: { ...answer, replaced: answer.replaced.filter((index) => index !== original.index) },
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
    // The row as it was sent, unless the human has since edited it, or a part checked holds it.
    const at = meanings.findIndex(
      (row) => holdsEnglish(row, original.row.english) && !holdsPartOf(answer, original.index, row),
    );
    if (at !== -1) {
      return {
        meanings: meanings.with(at, asRow(meaning)),
        answer: { ...answer, replaced: [...answer.replaced, original.index] },
      };
    }
  }
  // A row with the same English and another preposition, or none, takes Claude's.
  const sameEnglishAt = meanings.findIndex((row) => holdsEnglish(row, meaning.english));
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
    .map((part, at) => ({ at, row: meanings.findIndex((row) => isRow(row, part)), part }))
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
