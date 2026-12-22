// `Meanings` holds one meaning alone, or several numbered one a line, joined by `<br>`:
//
//   1. friend<br>2. companion
//
// A verb's meaning ends in the preposition it takes, drawn as a pill the card's Styling quizzes on
// the Production front, or in an empty marker for one that takes none:
//
//   1. to keep <span class="prep"><bdi lang="he">אֶת</bdi></span><br>2. to go<span class="no-prep"></span>
//
// The marker shows nothing on any card. It is there so a None the human chose reads back as None,
// where a line with neither, like any verb saved before prepositions were per meaning, reads back
// unchosen.
// *Rejected: telling None from unchosen by what else the note holds, because a verb saved before
// this can look exactly like one whose meanings all take none.*
// *Rejected: a separate field for prepositions, because it parts each one from its meaning.*
// *Rejected: parentheses, because Meanings already use them for English notes ("(computing) to
// save"), so a preposition in them is easy to skim past.*

import { ankiFieldHtmlToText, textToAnkiFieldHtml } from '@anki-hebrew/anki/html.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/normalize.ts';
import {
  GOVERNED_PREPOSITIONS,
  type GovernedPreposition,
  POINTED_PREPOSITIONS,
} from '@anki-hebrew/hebrew/preposition.ts';

export const PREPOSITION_CHOICES = [...GOVERNED_PREPOSITIONS, 'none'] as const;

export type PrepositionChoice = (typeof PREPOSITION_CHOICES)[number];

/** Pointed, as the card shows it. */
export function prepositionLabel(choice: PrepositionChoice): string {
  return choice === 'none' ? 'None' : POINTED_PREPOSITIONS[choice];
}

// A meaning as the editor holds it. The English is plain text, not HTML. Only a verb's meaning
// takes a preposition, absent until the human chooses one; another part of speech keeps it only so
// switching back to a verb loses nothing, and never writes it.
export type Meaning = { english: string; preposition?: PrepositionChoice };

// What Claude said about a line, which is there once Claude has answered about it.
export type ClaudeAnswered = {
  /** The wording Claude gave the line, absent where the line kept the wording it had. */
  english?: string;
  note?: PrepositionNote;
};

export type PrepositionNote = {
  /** The line's preposition when Claude answered, which the note is about. */
  preposition: PrepositionChoice;
  /** What Claude would choose, where that isn't the learner's choice. */
  instead?: PrepositionChoice;
  /** Claude's own words. */
  text?: string;
};

/** The wording a line isn't using, with any edits the learner made while it was. */
export type OtherWording = { source: 'wiktionary' | 'claude'; english: string };

// A meaning the learner checks to put on the card, from Wiktionary or added by Claude. Its English
// may be edited, and keeps the edits while unchecked.
export type OfferedLine = Meaning & {
  /** Tells the line from the others however it is reworded, so its checkbox keeps the focus. */
  key: string;
  /** The definitions it stands for, as Wiktionary wrote them. None for a meaning Claude added. */
  definitions: readonly string[];
  checked: boolean;
  /**
   * There while the line is checked only because it started so. It goes once the learner checks,
   * unchecks or moves the line, since Claude may then no longer reorder or uncheck it.
   */
  startedChecked?: true;
  claude?: ClaudeAnswered;
  /** There once Claude rewords a single definition, for the learner to swap with `english`. */
  otherWording?: OtherWording;
  /** On a line that combines definitions: a line for each alone, with any edits, to separate into. */
  parts?: readonly OfferedLine[];
  /** On one of those lines, while they are separated: the line to combine them into again. */
  combinedAs?: OfferedLine;
};

// One the learner typed has no `checked`, since it is always on the card.
type TypedLine = Meaning & {
  key?: never;
  definitions?: never;
  checked?: never;
  startedChecked?: never;
  claude?: ClaudeAnswered;
  otherWording?: never;
  parts?: never;
  combinedAs?: never;
};

// A line of the draft's meanings. The draft holds unchecked lines too, so undoing a pick drops all
// that the entry offered, and no code has to match a row to its checkbox by comparing English.
export type MeaningLine = TypedLine | OfferedLine;

type Lines<T> = readonly [T, ...T[]];

// Each meaning trimmed, in the order the human typed them. There is always a first one.
export type Meanings = Lines<{ english: string }>;

export type VerbMeanings = Lines<{ english: string; preposition: PrepositionChoice }>;

export function blankMeaning(): Meaning {
  return { english: '' };
}

export function isBlankMeaning({ english }: Meaning): boolean {
  return english.trim() === '';
}

// Compared after NFC, since a meaning copied from Wiktionary can quote Hebrew, like `[with לְ־ ‘for’]`.
export function holdsEnglish(meaning: Meaning, english: string): boolean {
  return isSamePointedText(meaning.english.trim(), english.trim());
}

/** Whether some line holds `english` exactly, give or take the spaces around it. */
export function holdsMeaning(lines: readonly Meaning[], english: string): boolean {
  return lines.some((line) => holdsEnglish(line, english));
}

export function isOffered(line: MeaningLine): line is OfferedLine {
  return line.key !== undefined;
}

/** The lines on the card: each one typed or checked. A blank one counts, as a row to type in. */
export function linesOnCard(lines: readonly MeaningLine[]): MeaningLine[] {
  return lines.filter((line) => !isOffered(line) || line.checked);
}

function toMeaning({ english, preposition }: MeaningLine): Meaning {
  return preposition === undefined ? { english } : { english, preposition };
}

/** What each line on the card says, without where it came from. */
export function meaningsOnCard(lines: readonly MeaningLine[]): Meaning[] {
  return linesOnCard(lines).map(toMeaning);
}

/** Whether the learner put the line on the card, by typing it or by checking it. */
export function isLearnersChoice(line: MeaningLine): boolean {
  return !isOffered(line) || (line.checked && line.startedChecked === undefined);
}

// Wiktionary's labels for Hebrew of another era, and for words that few people say today. An older
// era's label doesn't count beside “Modern Israeli”, as in “(Medieval, Modern Israeli) France”.
// Slang and formal words are neither, since a learner meets both.
const OLDER_HEBREW = /\b(biblical|hapax legomenon|medieval|mishnaic|rabbinic|talmud(ic)?)\b/i;
const SELDOM_SAID = /\b(archaic|dated|flowery|literary|obsolete|poetic|rare|uncommon)\b/i;

function isRareSense(english: string): boolean {
  const label = /^\(([^)]*)\)/.exec(english)?.[1] ?? '';
  return SELDOM_SAID.test(label) || (OLDER_HEBREW.test(label) && !/modern israeli/i.test(label));
}

/** Which of these meanings start checked: all but the rare senses, or all if every one is rare. */
export function startingMeanings(meanings: readonly string[]): ReadonlySet<string> {
  const everyday = meanings.filter((english) => !isRareSense(english));
  return new Set(everyday.length === 0 ? meanings : everyday);
}

// The wording the line is using, Claude's or Wiktionary's, before the learner edited it.
function offeredWording({ claude, definitions, otherWording }: OfferedLine): string {
  const claudes = otherWording?.source === 'claude' ? undefined : claude?.english;
  return claudes ?? definitions[0] ?? '';
}

/** What the line is called, even once emptied. */
export function englishOrOffered(line: OfferedLine): string {
  return isBlankMeaning(line) ? offeredWording(line) : line.english;
}

// Edits are kept for the next time it is checked, but an emptied line would leave nothing to check.
function unchecked({ startedChecked: _, ...line }: OfferedLine): OfferedLine {
  return { ...line, english: englishOrOffered(line), checked: false };
}

/**
 * The lines with each of `definitions` that none of them holds yet, after what the learner typed.
 * On a card with no meaning yet, all but the rare senses start checked. The lines replace a blank
 * row, whose preposition an entry's only definition keeps.
 */
export function withDefinitionsOffered(
  lines: readonly MeaningLine[],
  definitions: readonly string[],
): MeaningLine[] {
  const filled = lines.filter((line) => !isBlankMeaning(line));
  const starting = startingMeanings(filled.length === 0 ? definitions : []);
  const isOnlyMeaning = filled.length === 0 && definitions.length === 1;
  const preposition = isOnlyMeaning
    ? lines.find((line) => line.preposition)?.preposition
    : undefined;
  const offered = definitions.map(
    (definition): OfferedLine => ({
      english: definition,
      ...(preposition && { preposition }),
      key: definition,
      definitions: [definition],
      ...(starting.has(definition) ? { checked: true, startedChecked: true } : { checked: false }),
    }),
  );
  // An entry can repeat a definition.
  const unheld = offered.filter(
    ({ english }, index) => !holdsMeaning([...lines, ...offered.slice(0, index)], english),
  );
  return unheld.length === 0 && filled.length === 0 ? [...lines] : [...filled, ...unheld];
}

export function withLineChecked(lines: readonly MeaningLine[], line: OfferedLine): MeaningLine[] {
  return lines.map((other) => (other === line ? { ...line, checked: true } : other));
}

/**
 * The lines with `line` off the card: unchecked if it was offered, or else gone. A blank row takes
 * the place of the last line, so there is always one to check or to type in.
 */
export function withLineOffCard(lines: readonly MeaningLine[], line: MeaningLine): MeaningLine[] {
  const left = lines.flatMap((other) => {
    if (other !== line) return [other];
    return isOffered(other) ? [unchecked(other)] : [];
  });
  return left.length === 0 ? [blankMeaning()] : left;
}

function asLearnersChoice(line: MeaningLine): MeaningLine {
  if (!isOffered(line)) return line;
  const { startedChecked: _, ...chosen } = line;
  return chosen;
}

/** The lines with `line` traded with its neighbour `by` rows away on the card, if there is one. */
export function withLineMoved(
  lines: readonly MeaningLine[],
  line: MeaningLine,
  by: -1 | 1,
): MeaningLine[] {
  const rows = linesOnCard(lines);
  const neighbour = rows[rows.indexOf(line) + by];
  if (neighbour === undefined) return [...lines];
  return lines.map((other) => {
    if (other === line) return asLearnersChoice(neighbour);
    return other === neighbour ? asLearnersChoice(line) : other;
  });
}

/**
 * The lines with `row`, which Anki holds, back as the card's row `at`. It checks its line
 * again where that is still offered, so a meaning never shows twice.
 */
export function withLineRestored(
  lines: readonly MeaningLine[],
  row: MeaningLine,
  at: number,
): MeaningLine[] {
  const offered = lines.find((line) => isOffered(line) && !line.checked && line.key === row.key);
  const others = lines.filter((line) => line !== offered);
  const next = linesOnCard(others)[at];
  return others.toSpliced(
    next === undefined ? others.length : others.indexOf(next),
    0,
    offered === undefined ? toMeaning(row) : { ...row },
  );
}

/** The lines with `line` in its other wording, keeping the edits to the one it had. */
export function withWordingSwapped(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): MeaningLine[] {
  if (line.otherWording === undefined) return [...lines];
  const { source, english } = line.otherWording;
  const swapped: OfferedLine = {
    ...line,
    english,
    otherWording: {
      source: source === 'claude' ? 'wiktionary' : 'claude',
      english: englishOrOffered(line),
    },
  };
  return lines.map((other) => (other === line ? swapped : other));
}

/** The wording to offer under `line` in place of its own, and whether the learner edited it. */
export function swappableWording(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): (OtherWording & { isEdited: boolean }) | undefined {
  if (line.otherWording === undefined || !speaksForItsDefinitions(lines, line)) return undefined;
  const { source, english } = line.otherWording;
  const original = source === 'claude' ? line.claude?.english : line.definitions[0];
  return { source, english, isEdited: !isSamePointedText(english, original ?? '') };
}

/** Wiktionary's definitions to list under `line`, where Claude combined several into it. */
export function combinedDefinitions(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): readonly string[] {
  if (!isOffered(line) || line.definitions.length < 2) return [];
  return speaksForItsDefinitions(lines, line) ? line.definitions : [];
}

/**
 * The lines with each of the parts of `line` in its place, on the card if `line` was. Each takes its
 * preposition, and Claude's disagreement with that. Claude's own words show once, under the first.
 */
export function withLineSeparated(lines: readonly MeaningLine[], line: MeaningLine): MeaningLine[] {
  if (line.parts === undefined) return [...lines];
  const { parts, ...combinedAs } = line;
  const { checked, startedChecked, preposition, claude } = combinedAs;
  const separated = parts.map(
    (part, index): OfferedLine => ({
      ...part,
      checked,
      ...(startedChecked && { startedChecked }),
      ...(preposition && { preposition }),
      claude: { ...part.claude, ...noteOnPart(claude?.note, index) },
      combinedAs,
    }),
  );
  return lines.flatMap((other) => (other === line ? separated : [other]));
}

function noteOnPart(
  note: PrepositionNote | undefined,
  index: number,
): Pick<ClaudeAnswered, 'note'> {
  if (note === undefined || index === 0) return note === undefined ? {} : { note };
  const { text: _, ...disagreement } = note;
  return disagreement.instead === undefined ? {} : { note: disagreement };
}

/**
 * The lines separated along with `line`, itself among them, while they are next to each other. None
 * once another line is between them, or for a line that wasn't separated.
 */
export function separatedLines(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): readonly OfferedLine[] {
  const separated = separatedWith(lines, line);
  const [first] = separated;
  if (first === undefined) return [];
  const start = lines.indexOf(first);
  return separated.every((part, index) => lines[start + index] === part) ? separated : [];
}

// By key, since Svelte's state gives each line a copy of its own of the line it came from.
function separatedWith(lines: readonly MeaningLine[], line: MeaningLine): OfferedLine[] {
  const key = line.combinedAs?.key;
  if (key === undefined) return [];
  return lines.filter(
    (other): other is OfferedLine => isOffered(other) && other.combinedAs?.key === key,
  );
}

/**
 * The lines with those separated along with `line` combined again, as they were, where the first of
 * them is. The line is on the card if any of them was. It takes their preposition if they agree on
 * one, and otherwise keeps its own.
 */
export function withLinesCombined(lines: readonly MeaningLine[], line: MeaningLine): MeaningLine[] {
  if (line.combinedAs === undefined) return [...lines];
  const separated = separatedWith(lines, line);
  const { startedChecked: _, preposition: own, ...whole } = line.combinedAs;
  const checked = separated.filter((part) => part.checked);
  const [preposition, ...others] = new Set(separated.map((part) => part.preposition));
  const agreed = others.length === 0 ? preposition : own;
  const combined: OfferedLine = {
    ...whole,
    ...(agreed && { preposition: agreed }),
    checked: checked.length > 0,
    ...(checked.length > 0 && !checked.some(isLearnersChoice) && { startedChecked: true }),
    parts: separated.map(asPart),
  };
  return lines.flatMap((other) => {
    if (other === separated[0]) return [combined];
    return separated.some((part) => part === other) ? [] : [other];
  });
}

// Without what it takes from the combined line each time it is separated.
function asPart(line: OfferedLine): OfferedLine {
  const { combinedAs: _, startedChecked: __, preposition: ___, claude, ...part } = line;
  const { note: ____, ...answered } = claude ?? {};
  return { ...part, checked: false, claude: answered };
}

/** How a line of Claude's came to be: `from` is empty for a meaning that Wiktionary lacks. */
export type NewFromClaude = { from: readonly string[] };

/** Says that `line` is new from Claude, unless it is the one that speaks for its definitions. */
export function newFromClaude(
  lines: readonly MeaningLine[],
  line: MeaningLine,
): NewFromClaude | undefined {
  if (!isOffered(line) || line.claude?.english === undefined) return undefined;
  const isSplit = line.definitions.length > 0;
  return isSplit && speaksForItsDefinitions(lines, line) ? undefined : { from: line.definitions };
}

// Where Claude made several lines of the same definitions, only one offers their wording or lists
// them: the one in Wiktionary's wording, or else the first. Otherwise a line could offer the wording
// that another already has.
function speaksForItsDefinitions(lines: readonly MeaningLine[], line: OfferedLine): boolean {
  const alike = lines.filter(
    (other): other is OfferedLine =>
      isOffered(other) &&
      other.claude?.english !== undefined &&
      other.definitions.length === line.definitions.length &&
      other.definitions.every((definition) => line.definitions.includes(definition)),
  );
  return line === (alike.find(hasWiktionarysOffer) ?? alike[0]);
}

function hasWiktionarysOffer(line: OfferedLine): boolean {
  return isSamePointedText(offeredWording(line), line.definitions[0] ?? '');
}

/** Claude's note about the line's preposition, until the learner chooses another. */
export function currentNote({ claude, preposition }: MeaningLine): PrepositionNote | undefined {
  return claude?.note?.preposition === preposition ? claude?.note : undefined;
}

/** Each meaning on the card with English, trimmed, leaving out blank rows. */
export function filledMeanings(lines: readonly MeaningLine[]): Meaning[] {
  return meaningsOnCard(lines)
    .filter((meaning) => !isBlankMeaning(meaning))
    .map((meaning) => ({ ...meaning, english: meaning.english.trim() }));
}

/** The filled meanings' English alone, or `undefined` while there is none. */
export function completeMeanings(lines: readonly MeaningLine[]): Meanings | undefined {
  const [first, ...rest] = filledMeanings(lines).map(({ english }) => ({ english }));
  return first && [first, ...rest];
}

function isPrepositionChosen(meaning: Meaning): meaning is VerbMeanings[number] {
  return meaning.preposition !== undefined;
}

/** The filled meanings, or `undefined` while there is none or one's preposition is unchosen. */
export function completeVerbMeanings(lines: readonly MeaningLine[]): VerbMeanings | undefined {
  const filled = filledMeanings(lines);
  if (!filled.every(isPrepositionChosen)) return undefined;
  const [first, ...rest] = filled.map(({ english, preposition }) => ({ english, preposition }));
  return first && [first, ...rest];
}

function prepositionHtml(preposition: PrepositionChoice | undefined): string {
  if (preposition === undefined) return '';
  if (preposition === 'none') return '<span class="no-prep"></span>';
  return ` <span class="prep"><bdi lang="he">${POINTED_PREPOSITIONS[preposition]}</bdi></span>`;
}

function lineHtml({ english, preposition }: Meaning): string {
  return `${textToAnkiFieldHtml(english)}${prepositionHtml(preposition)}`;
}

export function meaningsToAnkiFieldHtml(meanings: Lines<Meaning>): string {
  if (meanings.length === 1) return lineHtml(meanings[0]);
  return meanings.map((meaning, index) => `${index + 1}. ${lineHtml(meaning)}`).join('<br>');
}

const PILL = /\s*<span class="prep"><bdi lang="he">([^<]*)<\/bdi><\/span>\s*$/;
const NO_PREP = /<span class="no-prep"><\/span>\s*$/;

function pointedPreposition(pointed: string): GovernedPreposition | undefined {
  return GOVERNED_PREPOSITIONS.find((preposition) =>
    isSamePointedText(POINTED_PREPOSITIONS[preposition], pointed),
  );
}

// A pill holding a preposition no chip offers stays in the English, so the human sees it.
function lineFromHtml(html: string): Meaning {
  if (NO_PREP.test(html)) {
    return { english: ankiFieldHtmlToText(html.replace(NO_PREP, '')), preposition: 'none' };
  }
  const pill = PILL.exec(html);
  const preposition = pill?.[1] === undefined ? undefined : pointedPreposition(pill[1]);
  if (preposition === undefined) return { english: ankiFieldHtmlToText(html) };
  return { english: ankiFieldHtmlToText(html.replace(PILL, '')), preposition };
}

/** Each meaning in a `Meanings` field, without the numbers composition adds. */
export function meaningsFromHtml(html: string): Meaning[] {
  const lines = html
    .split(/<br\s*\/?>/i)
    .map(lineFromHtml)
    .filter(({ english }) => english !== '');
  // Only a list numbered from 1 is one composition wrote, so a meaning like `1. Kings` stays.
  const numbered =
    lines.length > 1 && lines.every(({ english }, index) => english.startsWith(`${index + 1}. `));
  return lines.map((line) =>
    numbered ? { ...line, english: line.english.replace(/^\d+\. /, '') } : line,
  );
}
