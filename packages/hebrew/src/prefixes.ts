// The one-letter words Hebrew writes joined to the next word, in the order they stack: ו (and),
// then ש (that) or a conjunction built on it, then a preposition or the article. ה after ב, כ or
// ל is not written, since בַּבַּיִת is בְּ + הַבַּיִת, but after מ it is: מהבית.
const CLITIC_PREFIX = /^ו?(?:ש|כש|מש|לכש)?(?:ה|מה|[בכלמ])?$/;

// The shortest stem a split may leave. A one-letter stem is almost always a word that only looks
// prefixed, like של or מה.
const MIN_STEM_LENGTH = 2;

export type PrefixSplit = { prefix: string; stem: string };

/**
 * Every way to read `word`, unpointed, as clitic prefixes then a stem, starting with `word` itself
 * unsplit. A split is only a candidate: the letters of מכונית's מ belong to the stem.
 */
export function prefixSplits(word: string): PrefixSplit[] {
  const letters = [...word];
  const splits = letters
    .slice(0, -MIN_STEM_LENGTH)
    .map((_, index) => ({
      prefix: letters.slice(0, index + 1).join(''),
      stem: letters.slice(index + 1).join(''),
    }))
    .filter(({ prefix }) => CLITIC_PREFIX.test(prefix));
  return [{ prefix: '', stem: word }, ...splits];
}
