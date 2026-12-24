// What “Improve with Claude” tells Claude about a word's meanings that depends on its part of speech.
// The rules every word shares are in `meanings.ts`. An example belongs here, since a verb's would
// only distract Claude from a noun.

import { VERB_MEANING_PREPOSITION_HELP } from '#lib/field-help.ts';
import { PREPOSITION_RULES } from './verb-prepositions.ts';

export type MeaningRules = {
  /** What the prompt calls the word. */
  called: string;
  /** What the card does with the meanings. */
  card: string;
  /** What the learner reads beside them. */
  help: string;
  /** Sections for this part of speech alone, before those on the definitions and the lines. */
  background: string[];
  /** Dictionary labels that an everyday meaning drops. */
  droppedLabels: string;
  /** When a definition becomes several meanings, and when several become one. */
  definitions: string[];
  /** What a line of the learner's looks like, after “The learner’s lines”. */
  lineFormat: string;
  lines: string[];
  /** Sections on the meanings Claude may add. */
  adding: string[];
  /** How the deck writes a meaning. */
  english: string;
  /** What to put in the answer's fields that only this part of speech has. */
  answerFields: string[];
};

const VERB_HELP = [
  VERB_MEANING_PREPOSITION_HELP.lead,
  ...VERB_MEANING_PREPOSITION_HELP.cases.map((line) => `- ${line}`),
].join('\n');

// Trials set these rules. Without them Claude kept the two “to sit” definitions of ישב apart, combined
// “to eat” with “to devour”, and replaced a None the human chose where מ fits too.
export const VERB_RULES: MeaningRules = {
  called: 'verb',
  card:
    'The card lists the verb’s English meanings, each with the preposition the verb takes in that ' +
    'meaning, and quizzes the learner on each preposition.',
  help: `This is the help they see when they choose a preposition:\n\n${VERB_HELP}`,
  background: [`Prepositions:\n${PREPOSITION_RULES}`],
  droppedLabels: '“(transitive)” and “(computing)”',
  definitions: [
    'Make several meanings of a definition when its roles take different prepositions a ' +
      'beginner meets often, as “to talk” becomes “to talk with” עם and “to talk about” על. Where ' +
      'the verb takes a different preposition for the person than for the thing, like לספר, give ' +
      'each its own meaning.',
    'Where the learner chose a preposition for a definition, give one of its meanings that ' +
      'preposition, unless the verb never takes it in that meaning.',
    'Combine definitions into one meaning when learning one is learning the others: the same ' +
      'act with the same preposition, told apart only by the circumstances, like “to find by ' +
      'chance” and “to find by searching”, or by being in a position and getting into it, like ' +
      '“to be lying down” and “to lie down”. Definitions stay apart when they are done to ' +
      'different kinds of things, like “to run (a race)” and “to run (a program)”, or say more or ' +
      'less than each other, like “to break” and “to shatter”.',
  ],
  lineFormat: ', each ending in the preposition they chose, if any',
  lines: [
    'Keep a preposition they chose unless the verb never takes it in that meaning. Where ' +
      'another would fit too, keep theirs.',
    'Keep a None they chose when the meaning is often said with no object after it.',
    'When a beginner often meets the line’s meaning with another preposition too, add a ' +
      'meaning for that preposition, with the line’s number in `from` and English that names what ' +
      'follows, like “to go away from, leave (a place)” מ beside their “to go away, depart”. Never ' +
      'add one with the line’s own preposition.',
  ],
  adding: [
    'Add a meaning that neither the dictionary nor the learner has only when another preposition ' +
      'gives the verb a different sense that a beginner would meet in everyday speech, like “to ' +
      'look after” על beside “to keep” את. A preposition that only says with whom, where or how it ' +
      'happens doesn’t count, nor does a slang or formal sense. Set its `from` to null and its ' +
      '`definitions` to an empty list. Most verbs need none added.',
  ],
  english:
    'English starting “to” after any label, short, with commas between shades of one ' +
    'sense (“to walk, go”). Add a few words in parentheses only when they tell the meaning from ' +
    'the verb’s others (“to run (a program)”), and the English preposition when it tells roles ' +
    'apart (“to talk with”).',
  answerFields: [
    '`note`: null, unless a preposition the learner chose is wrong here, or another preposition ' +
      'is as common in this meaning. Then say why in a few words of English, naming the Hebrew ' +
      'preposition. The learner’s choice stays on their card, so don’t say you changed it.',
  ],
};
