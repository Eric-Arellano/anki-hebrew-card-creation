import type { Gender } from '@anki-hebrew/hebrew/gender.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/normalize.ts';
import { type IrregularPlural, irregularPlural } from '@anki-hebrew/hebrew/plural.ts';
import { englishPlural } from '../english-plural.ts';
import { filledMeanings } from '../meanings/complete.ts';
import type { MeaningLine } from '../meanings/line.ts';
import type { NounDraft } from '../parts-of-speech/noun.ts';
import { pluralVariantAnswers } from '../parts-of-speech/tov.ts';

type PluralHint = {
  plural: string;
  reason: IrregularPlural;
  // What a variant card for it could ask for, pointed: `שֻׁלְחָנוֹת טוֹבִים`.
  answers: string[];
  // The English a variant card for it could show, `good tables`, or blank when unknown.
  prompt: string;
};

/** The plurals in `noun` irregular enough to suggest a variant card for, the human to decide. */
export function pluralHints(
  noun: NounDraft,
  pointed: string,
  meanings: readonly MeaningLine[],
): PluralHint[] {
  if (noun.gender === undefined || noun.pluralOnly) return [];
  // The first meaning is the one the card leads with.
  const [meaning] = filledMeanings(meanings);
  const pairs: { singular: string; plural: string; gender: Gender; prompt: string }[] = [
    {
      singular: pointed,
      plural: noun.plural,
      gender: noun.gender,
      prompt: meaning === undefined ? '' : `good ${englishPlural(meaning.english)}`,
    },
    // A feminine counterpart is a noun in its own right: `אֵם` → `אִמָּהוֹת`. Its English is
    // nowhere in the note, and “female dogs” would be wrong for מלכה.
    ...(noun.gender === 'm'
      ? [{ singular: noun.feminine, plural: noun.femininePlural, gender: 'f' as const, prompt: '' }]
      : []),
  ];
  const hints = pairs.flatMap((pair) => {
    const reason = irregularPlural(pair);
    if (reason === undefined) return [];
    return [
      {
        plural: pair.plural.trim(),
        reason,
        answers: pluralVariantAnswers(pair.plural, pair.gender),
        prompt: pair.prompt,
      },
    ];
  });
  // The same plural typed under both genders is one hint.
  return hints.filter(
    (hint, index) =>
      hints.findIndex((other) => isSamePointedText(other.plural, hint.plural)) === index,
  );
}
