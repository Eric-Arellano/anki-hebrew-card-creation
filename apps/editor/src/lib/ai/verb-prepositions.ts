// How every prompt writes a verb's meanings with their prepositions, and the rules for choosing one.

import type { Meaning } from '@anki-hebrew/card/meanings/line.ts';

/** A verb's meanings as every prompt shows them: numbered, each with its unpointed preposition. */
export function verbMeaningLines(meanings: readonly Meaning[]): string {
  return meanings
    .map(
      ({ english, preposition }, index) =>
        `${index + 1}. ${english} [${preposition ?? 'not chosen'}]`,
    )
    .join('\n');
}

// What counts as a meaning's preposition. The review check quotes it too, so it holds the examples
// to the rules they were written by. Trials broke these without it: את for חשב, את for the language
// after מדבר, and ב for where you work.
export const PREPOSITION_RULES =
  '- A meaning’s preposition is the one that comes right after the verb in that meaning, before ' +
  'its object, as a native speaker in today’s Israel says it. A place you go to counts as an ' +
  'object: ללכת takes ל, from הלכתי לים. A place where it happens doesn’t, so “to work” in ' +
  'עובד בבנק takes none, unless the verb needs it, as גר needs ב.\n' +
  '- For a direct object it is את, even though את drops before an indefinite one: “to see” ' +
  'takes את, from ראיתי את הסרט, even though ראיתי סרט has none. A meaning takes את only where a ' +
  'native speaker would say it before a definite object, so the language after מדבר never does.\n' +
  '- An infinitive or a ש clause after the verb isn’t an object: “to want” takes את, from ' +
  'רוצה את הספר, even though רוצה לאכול has none.\n' +
  '- A meaning takes none only when it is said with no object after the verb, like “to sleep”, ' +
  'or “to go away, depart” in הוא כבר הלך. A meaning with a direct object never takes none, even ' +
  'when the object is left out: “to eat” takes את, though אני אוכל has no object.';
