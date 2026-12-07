// The other words a note's spelling could be read as without niqqud, which both the suggestions
// and the check tell Claude about, so a Reading context can be judged against them.
import type { DictionaryCandidate, DictionaryLookup } from '#lib/api/dictionary.ts';
import { isSameReading, toDefectiveKey, toLookupKey } from '#lib/hebrew/normalize.ts';
import type { PartOfSpeech } from '#lib/note-type.ts';
import { lookUp, withDictionary } from '#lib/server/dictionary/lookup.ts';
import type { DictionaryPaths } from '#lib/server/dictionary/paths.ts';

export type Homograph = { pointed: string; partOfSpeech: PartOfSpeech; definitions: string[] };

/**
 * The other words `word` could be read as without niqqud: the entries spelled `word` other than
 * the note's own. None when `pointed` is blank, since then nothing tells the note's own entry
 * apart.
 */
export function homographsOf(
  lookup: DictionaryLookup,
  word: string,
  pointed: string,
  partOfSpeech: PartOfSpeech,
): Homograph[] {
  if (lookup.match !== 'exact' || pointed.trim() === '') return [];
  const key = toLookupKey(word);
  // By its reading, since the note's niqqud may come from a source that points the word another
  // way, and its own entry would then be listed as a word to tell it apart from. Two words can
  // share a reading, like פָּרָה, “cow” and “to be fruitful”, so the part of speech picks the
  // note's own among them, unless none has it: the note may file the word under another part of
  // speech than Wiktionary does. Its own word is every entry under that one's etymology, since
  // Wiktionary files one word as two parts of speech too, like תָּדִיר, “frequent” and
  // “frequently”.
  const sameReading = lookup.candidates.filter((candidate) =>
    readingsOf(candidate).some((own) => isSameReading(own, pointed)),
  );
  const samePartOfSpeech = sameReading.filter(
    (candidate) => candidate.partOfSpeech === partOfSpeech,
  );
  const own =
    samePartOfSpeech.length === 0
      ? sameReading
      : sameReading.filter((candidate) =>
          samePartOfSpeech.some(
            (mine) =>
              mine.title === candidate.title && mine.etymologyNumber === candidate.etymologyNumber,
          ),
        );
  return lookup.candidates.flatMap((candidate) => {
    const spelled = readingSpelled(candidate, key);
    if (spelled === undefined || own.includes(candidate)) return [];
    return [
      {
        pointed: spelled,
        partOfSpeech: candidate.partOfSpeech,
        definitions: candidate.definitions,
      },
    ];
  });
}

// A lemma the lookup reached through one of its forms isn't a reading of this spelling: `כלב`
// finds `כַּלְבָּה` through its masculine. A verb's infinitive is, since the deck files a verb under
// it, and its entry is titled with the past: `לפנות` is `לִפְנוֹת`, "to turn", or `לְפַנּוֹת`, "to
// clear". Only by the source's own unpointed infinitive, as stripping the pointed one misspells
// some (`source-forms.ts`). So is another spelling of the same word: `פרה` is `פָּרָה`, "cow", or
// `פֶּרֶה`, the biblical spelling of `פֶּרֶא`, "wild ass". But not one that only leaves out the
// title's ו or י, like `ספר` for `סִפֵּר`: Hebrew without niqqud spells that word `סיפר`.
function readingSpelled(candidate: DictionaryCandidate, key: string): string | undefined {
  if (candidate.pointed !== undefined && toLookupKey(candidate.title) === key) {
    return candidate.pointed;
  }
  const alternative = candidate.alternatives.find(
    (spelling) =>
      toLookupKey(spelling) === key && toDefectiveKey(key) !== toDefectiveKey(candidate.title),
  );
  if (alternative !== undefined || candidate.partOfSpeech !== 'verb') return alternative;
  return candidate.verb.infinitives.find(
    ({ unpointed }) => unpointed !== undefined && toLookupKey(unpointed) === key,
  )?.pointed;
}

function readingsOf(candidate: DictionaryCandidate): string[] {
  return [
    ...(candidate.pointed === undefined ? [] : [candidate.pointed]),
    ...candidate.alternatives,
    ...(candidate.partOfSpeech === 'verb'
      ? candidate.verb.infinitives.map(({ pointed }) => pointed)
      : []),
  ];
}

/** `word`'s homographs, looked up in the dictionary. Throws `DictionaryUnavailableError`. */
export function lookUpHomographs(
  paths: DictionaryPaths,
  word: string,
  pointed: string,
  partOfSpeech: PartOfSpeech,
): Homograph[] {
  return withDictionary(paths, (db, staleIndex) =>
    homographsOf(lookUp(db, word, staleIndex), word, pointed, partOfSpeech),
  );
}

/** `homographs` as a prompt lists them, under what the note's spelling could also be. */
export function homographLines(homographs: readonly Homograph[]): string {
  return [
    'Without niqqud, its spelling could also be:',
    ...homographs.map(
      ({ pointed, partOfSpeech, definitions }) =>
        `- ${pointed} (${partOfSpeech}): ${definitions.join('; ')}`,
    ),
  ].join('\n');
}
