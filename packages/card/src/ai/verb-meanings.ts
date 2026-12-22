// What “Improve with Claude” asks about a verb's meanings, and how the answer improves the list.
//
// Claude edits the list, and the learner chooses from it. So an answer never takes a definition out
// of the list, checks a meaning, or changes what the learner typed or chose.
// *Rejected: replacing the meanings with the answer whole, because which meanings to learn is the
// learner's choice, and Claude guesses it wrong.*
// *Rejected: swapping the learner's row for Claude's, and giving it back on unchecking, because the
// rule takes a page to explain.*

import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { isSamePointedText } from '@anki-hebrew/hebrew/normalize.ts';
import {
  filledMeanings,
  holdsEnglish,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type MeaningLine,
  type OfferedLine,
  type OtherWording,
  type PrepositionChoice,
  type PrepositionNote,
} from '../meanings.ts';
import type { DefinitionAsked, SuggestedVerbMeaning, VerbMeaningsRequest } from './requests.ts';

/**
 * Whether Claude has something to do for a verb's `lines`: a definition it hasn't been asked about,
 * or a meaning on the card with no preposition.
 */
export function canImproveVerbMeanings(lines: readonly MeaningLine[]): boolean {
  return (
    lines.some((line) => isOffered(line) && line.claude === undefined) ||
    filledMeanings(lines).some(({ preposition }) => preposition === undefined)
  );
}

export function verbMeaningsRequest(
  { word, pointed, meanings }: { word: string; pointed: string; meanings: readonly MeaningLine[] },
  pickedEntry: DictionaryCandidate | undefined,
): VerbMeaningsRequest {
  const verb = pickedEntry?.partOfSpeech === 'verb' ? pickedEntry : undefined;
  // Every definition the editor lists, whatever the entry's part of speech.
  const definitions = pickedEntry?.definitions ?? [];
  const worded = linesOnCard(meanings).filter(
    (line) => !isBlankMeaning(line) && (line.claude !== undefined || !holdsAny(line, definitions)),
  );
  const unanswered = meanings.filter((line) => line.claude === undefined && !worded.includes(line));
  return {
    word: word.trim(),
    pointed: pointed.trim(),
    meanings: filledMeanings(worded),
    dictionaryDefinitions: definitions.map((definition) => definitionAsked(definition, unanswered)),
    dictionaryPrepositions: verb?.verb.prepositions ?? [],
  };
}

function definitionAsked(english: string, unanswered: readonly MeaningLine[]): DefinitionAsked {
  const line = unanswered.find((each) => standsForAny(each, [english]));
  if (line === undefined) return { english, isCovered: true };
  const { preposition } = line;
  return { english, isCovered: false, ...(preposition && { preposition }) };
}

/** Whether an answer to `asked` still fits, the word and its picked entry being the same. */
export function isAboutSameVerb(asked: VerbMeaningsRequest, now: VerbMeaningsRequest): boolean {
  return (
    asked.word === now.word &&
    JSON.stringify(definitionsIn(asked)) === JSON.stringify(definitionsIn(now))
  );
}

function definitionsIn({ dictionaryDefinitions }: VerbMeaningsRequest): string[] {
  return dictionaryDefinitions.map(({ english }) => english);
}

// One of Claude's meanings, with the line it is about: the learner's it came from, or a definition's.
// A meaning Claude added is about none.
type Placed = {
  suggestion: SuggestedVerbMeaning;
  definitions: readonly string[];
  about: MeaningLine | undefined;
};

/**
 * The lines improved by Claude's answer to `asked`. They may have changed since Claude was asked, so
 * the answer applies to each line as it is now, and what Claude said of a line since gone is dropped.
 * The typed lines are all still there, in the same order.
 */
export function withVerbMeaningsImproved(
  lines: readonly MeaningLine[],
  asked: VerbMeaningsRequest,
  suggested: readonly SuggestedVerbMeaning[],
): MeaningLine[] {
  const placed = suggested.map((suggestion) => place(suggestion, lines, asked));
  const used = placed.filter((each) => isUsed(each, placed, lines));
  const reworked = new Set(used.map(({ about }) => about));
  const improved = used.map((each, rank) => {
    const { about, suggestion } = each;
    const isKept = about !== undefined && keptOn(about, used) === each;
    const combined = lines.filter(
      (line): line is OfferedLine =>
        !reworked.has(line) && combinesInto(line, each, isKept ? about : undefined),
    );
    const line = isKept ? improvedLine(about, suggestion, combined) : addedLine(each, combined);
    const from = isKept ? about : (combined.find(({ checked }) => checked) ?? about);
    return { line, rank, was: from === undefined ? lines.length : lines.indexOf(from), combined };
  });
  const gone = new Set<MeaningLine>(improved.flatMap(({ combined }) => combined));
  const untouched = lines.flatMap((line, was) =>
    reworked.has(line) || gone.has(line)
      ? []
      : [{ line: isOffered(line) ? { claude: {}, ...line } : line, rank: rankSkipped(line), was }],
  );
  return inClaudesOrder([...improved, ...untouched]);
}

function place(
  suggestion: SuggestedVerbMeaning,
  lines: readonly MeaningLine[],
  asked: VerbMeaningsRequest,
): Placed {
  const definitions = suggestion.fromDefinitionIndices.flatMap(
    (index) => asked.dictionaryDefinitions[index]?.english ?? [],
  );
  const drawnFrom = lines.filter(
    (line) => line.claude === undefined && standsForAny(line, definitions),
  );
  return {
    suggestion,
    definitions,
    about:
      lineAsked(lines, asked, suggestion.fromRowIndex) ?? linesOnCard(drawnFrom)[0] ?? drawnFrom[0],
  };
}

// The line a row of the request was sent from, while it still reads the same. Lines that share their
// English are told apart by their order, and by nothing once one of them is gone.
function lineAsked(
  lines: readonly MeaningLine[],
  asked: VerbMeaningsRequest,
  index: number | undefined,
): MeaningLine | undefined {
  const row = index === undefined ? undefined : asked.meanings[index];
  if (row === undefined) return undefined;
  const alikeNow = linesOnCard(lines).filter((line) => holdsEnglish(line, row.english));
  const alikeAsked = asked.meanings.filter((other) => holdsEnglish(other, row.english));
  return alikeNow.length === alikeAsked.length ? alikeNow[alikeAsked.indexOf(row)] : undefined;
}

// A typed line stands for a definition it holds word for word, which the list doesn't offer again.
function standsForAny(line: MeaningLine, definitions: readonly string[]): boolean {
  return isOffered(line)
    ? definitions.some((definition) => line.definitions.includes(definition))
    : holdsAny(line, definitions);
}

function holdsAny(line: MeaningLine, definitions: readonly string[]): boolean {
  return definitions.some((definition) => holdsEnglish(line, definition));
}

function isUsed(each: Placed, placed: readonly Placed[], lines: readonly MeaningLine[]): boolean {
  const { suggestion, definitions, about } = each;
  if (about === undefined) {
    // One about a line or a definition was meant for a line since edited, or improved before.
    const isAdded = suggestion.fromRowIndex === undefined && definitions.length === 0;
    return isAdded && !isListed(suggestion, lines);
  }
  if (keptOn(about, placed) === each) return true;
  // A line Claude already answered about has had its other meanings offered.
  return about.claude === undefined && !isListed(suggestion, lines);
}

function isListed(suggestion: SuggestedVerbMeaning, lines: readonly MeaningLine[]): boolean {
  return lines.some(
    (line) =>
      line.key === addedKey(suggestion) ||
      ([line, line.otherWording].some(
        (wording) => wording !== undefined && holdsEnglish(wording, suggestion.english),
      ) &&
        line.preposition === suggestion.preposition),
  );
}

// Of Claude's meanings for one line, the one the line itself becomes. The others go beside it.
function keptOn(line: MeaningLine, placed: readonly Placed[]): Placed | undefined {
  const parts = placed.filter(({ about }) => about === line);
  return (
    parts.find(({ suggestion }) => suggestion.preposition === line.preposition) ??
    parts.find(({ suggestion }) => holdsEnglish(line, suggestion.english)) ??
    parts[0]
  );
}

function hasWiktionarysWording(line: MeaningLine): line is OfferedLine {
  const [definition] = line.definitions ?? [];
  return line.claude === undefined && definition !== undefined && holdsEnglish(line, definition);
}

// Whether `line`, which none of Claude's meanings is about, is part of the one placed on `kept`, or
// on a new line. Only definitions with one preposition combine, and none the learner edited.
function combinesInto(
  line: MeaningLine,
  { suggestion, definitions }: Placed,
  kept: MeaningLine | undefined,
): boolean {
  function fits({ preposition }: MeaningLine): boolean {
    return preposition === undefined || preposition === suggestion.preposition;
  }
  return (
    hasWiktionarysWording(line) &&
    standsForAny(line, definitions) &&
    fits(line) &&
    (kept === undefined || (hasWiktionarysWording(kept) && fits(kept)))
  );
}

function improvedLine(
  line: MeaningLine,
  suggestion: SuggestedVerbMeaning,
  combined: readonly OfferedLine[],
): MeaningLine {
  const preposition = line.preposition ?? suggestion.preposition;
  const note = noteOn(preposition, suggestion) ?? line.claude?.note;
  const claude = { ...line.claude, ...(note && { note }) };
  if (!hasWiktionarysWording(line)) return { ...line, preposition, claude };
  const { english } = suggestion;
  const definitions = [...line.definitions, ...combined.flatMap((other) => other.definitions)];
  return {
    ...line,
    english,
    preposition,
    definitions,
    claude: { ...claude, english },
    ...wiktionarysWording(definitions, english),
  };
}

// None for a line that combines definitions, since no one of them says all it does.
function wiktionarysWording(
  [only, ...others]: readonly string[],
  claudes: string,
): { otherWording?: OtherWording } {
  if (only === undefined || others.length > 0 || isSamePointedText(only, claudes)) return {};
  return { otherWording: { source: 'wiktionary', english: only } };
}

function addedLine(
  { suggestion, definitions, about }: Placed,
  combined: readonly OfferedLine[],
): OfferedLine {
  const { english, preposition } = suggestion;
  const note = noteOn(preposition, suggestion);
  // A definition that keeps a line of its own isn't this one's.
  const covered = [about, ...combined].flatMap((line) => line?.definitions ?? []);
  const drawnFrom = definitions.filter((definition) => covered.includes(definition));
  return {
    english,
    preposition,
    key: addedKey(suggestion),
    definitions: drawnFrom,
    checked: combined.some(({ checked }) => checked),
    claude: { english, ...(note && { note }) },
    ...wiktionarysWording(drawnFrom, english),
  };
}

// No definition is a key of this shape, since none ends in a bare preposition.
function addedKey({ english, preposition }: SuggestedVerbMeaning): string {
  return `${english} ${preposition}`;
}

function noteOn(
  preposition: PrepositionChoice,
  suggestion: SuggestedVerbMeaning,
): PrepositionNote | undefined {
  const agrees = preposition === suggestion.preposition;
  if (agrees && suggestion.note === undefined) return undefined;
  return {
    preposition,
    ...(!agrees && { instead: suggestion.preposition }),
    ...(suggestion.note !== undefined && { text: suggestion.note }),
  };
}

type Ranked = { line: MeaningLine; rank: number; was: number };

// The learner's meanings go first and a blank row last, as they do before Claude is asked.
function rankSkipped(line: MeaningLine): number {
  if (isOffered(line) && !line.checked) return Number.MAX_SAFE_INTEGER - 1;
  return isBlankMeaning(line) ? Number.MAX_SAFE_INTEGER : -1;
}

// Everyday meanings first, as Claude lists them, but the lines on the card keep their own order
// among the places they take.
function inClaudesOrder(ranked: readonly Ranked[]): MeaningLine[] {
  const ordered = ranked.toSorted((a, b) => a.rank - b.rank).map(({ line }) => line);
  const onCard = linesOnCard(ranked.toSorted((a, b) => a.was - b.was).map(({ line }) => line));
  const places = linesOnCard(ordered);
  return ordered.map((line) => onCard[places.indexOf(line)] ?? line);
}
