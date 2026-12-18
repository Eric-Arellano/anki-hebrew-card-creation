import { toLookupKey } from '@anki-hebrew/hebrew/normalize.ts';
import { prefixSplits } from '@anki-hebrew/hebrew/prefixes.ts';
import { hebrewWords } from '@anki-hebrew/hebrew/words.ts';

/** The lemmas `word` may be, as lookup keys; none when the dictionary has no such word. */
export type LemmaLookup = (word: string) => readonly string[];

export type Coverage = {
  // Running words, so a word said twice counts twice.
  words: number;
  known: number;
  // Each once, in the order the text first has them.
  unknown: string[];
  // Words no split finds in the dictionary, which are never counted as known.
  unresolved: string[];
};

export type KnownWords = {
  // Lookup keys. A deck word counts as itself too, for a word the dictionary lacks: slang, a name.
  // A word known without a card counts only as itself.
  lemmas: ReadonlySet<string>;
  // The deck's words of more than one word, like בית ספר, as their words' keys.
  phrases: readonly (readonly string[])[];
};

/**
 * What `deckWords` make known, with `wordsWithoutCards`: base words like אני, which the learner
 * knows but has no card for.
 */
export function knownWords(
  deckWords: readonly string[],
  wordsWithoutCards: readonly string[],
  lemmasOf: LemmaLookup,
): KnownWords {
  const keys = deckWords.map(toLookupKey).filter((key) => key !== '');
  return {
    // A word without a card isn't expanded to every lemma its spelling may be, because for these
    // short words that is often another word: מי would bring in מים, and אם would bring in אב.
    // Its forms still count, since the dictionary resolves לנו to ל and איתו to עם.
    lemmas: new Set([
      ...keys.flatMap((key) => [key, ...lemmasOf(key)]),
      ...wordsWithoutCards.map(toLookupKey),
    ]),
    phrases: keys.map((key) => key.split(' ')).filter((words) => words.length > 1),
  };
}

function hasStem(word: string | undefined, stem: string): boolean {
  return word !== undefined && prefixSplits(word).some((split) => split.stem === stem);
}

// Each word of a phrase may take a prefix of its own: לשדה התעופה is שדה תעופה.
function phraseWordIndexes(words: readonly string[], phrases: KnownWords['phrases']): Set<number> {
  return new Set(
    words.flatMap((_, start) =>
      phrases
        .filter((phrase) => phrase.every((stem, offset) => hasStem(words[start + offset], stem)))
        .flatMap((phrase) => phrase.map((_, offset) => start + offset)),
    ),
  );
}

type WordStatus = 'known' | 'unknown' | 'unresolved';

// Any split counts, not just the first that resolves: לבית as written finds only the verb ביית.
// The cost is that a stem which happens to be a known word counts an unknown word as known.
function statusOf(word: string, lemmasOf: LemmaLookup, known: ReadonlySet<string>): WordStatus {
  const readings = prefixSplits(word).map(({ stem }) => ({ stem, lemmas: lemmasOf(stem) }));
  if (readings.some(({ stem, lemmas }) => [stem, ...lemmas].some((lemma) => known.has(lemma)))) {
    return 'known';
  }
  return readings.some(({ lemmas }) => lemmas.length > 0) ? 'unknown' : 'unresolved';
}

function wordsWith(
  statuses: readonly { word: string; status: WordStatus }[],
  wanted: WordStatus,
): string[] {
  return statuses.filter(({ status }) => status === wanted).map(({ word }) => word);
}

/** How much of `text` is words whose lemma is `known`. */
export function coverageOf(text: string, lemmasOf: LemmaLookup, known: KnownWords): Coverage {
  const words = hebrewWords(text);
  const inPhrase = phraseWordIndexes(words, known.phrases);
  const statuses = words.map((word, index) => ({
    word,
    status: inPhrase.has(index) ? 'known' : statusOf(word, lemmasOf, known.lemmas),
  }));
  return {
    words: statuses.length,
    known: wordsWith(statuses, 'known').length,
    unknown: [...new Set(wordsWith(statuses, 'unknown'))],
    unresolved: [...new Set(wordsWith(statuses, 'unresolved'))],
  };
}

/** The words of a word list: one a line, with `#` starting a comment. */
export function parseWordList(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/#.*/, '').trim())
    .filter((word) => word !== '');
}

/** `coverage` as `pnpm listening coverage` prints it. */
export function formatCoverage({ words, known, unknown, unresolved }: Coverage): string {
  const share = words === 0 ? 0 : Math.round((known / words) * 100);
  return [
    `Known: ${share}% (${known} of ${words} words)`,
    ...(unknown.length > 0 ? [`Not in your deck: ${unknown.join(' ')}`] : []),
    ...(unresolved.length > 0 ? [`Not in Wiktionary: ${unresolved.join(' ')}`] : []),
  ].join('\n');
}
