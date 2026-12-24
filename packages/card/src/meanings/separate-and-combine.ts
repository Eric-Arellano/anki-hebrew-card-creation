import {
  type ClaudeAnswered,
  isLearnersChoice,
  isOffered,
  type MeaningLine,
  type OfferedLine,
  type PrepositionNote,
} from './line.ts';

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
