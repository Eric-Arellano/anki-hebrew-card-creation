import type { VerbMeaningSuggestions } from '@anki-hebrew/card/ai/requests.ts';
import type { Graded } from '../graded.ts';
import type { VerbMeaningsCase } from './cases.ts';

function isSameSet(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((index) => b.includes(index));
}

export function gradeVerbMeanings(
  { name, request, expected, combined, uncommon }: VerbMeaningsCase,
  { meanings }: VerbMeaningSuggestions,
): Graded {
  const wrongPrepositions = expected.flatMap((want) => {
    const matching = meanings.filter(({ english }) => english.includes(want.meaning));
    if (matching.length === 0) return [`MISSING ${name}: no meaning with “${want.meaning}”`];
    return matching.flatMap(({ english, preposition }) =>
      want.takes.includes(preposition) ? [] : [`WRONG ${name}: “${english}” takes ${preposition}`],
    );
  });

  const definitionProblems = request.dictionaryDefinitions.flatMap((definition, index) => {
    if (definition.isCovered) return [];
    const drawn = meanings.filter((each) => each.fromDefinitionIndices.includes(index));
    if (drawn.length === 0) return [`SKIPPED ${name}: “${definition.english}”`];
    const chosen = definition.preposition;
    return chosen === undefined || drawn.some(({ preposition }) => preposition === chosen)
      ? []
      : [`OVERRODE ${name}: ${chosen} for “${definition.english}”`];
  });

  // One whose definitions each have a meaning of their own too only adds a preposition they share.
  const alone = meanings.flatMap(({ fromDefinitionIndices: [only, ...others] }) =>
    only === undefined || others.length > 0 ? [] : [only],
  );
  const combinations = meanings.filter(
    ({ fromDefinitionIndices }) =>
      fromDefinitionIndices.length > 1 &&
      !fromDefinitionIndices.every((index) => alone.includes(index)),
  );
  const combinationProblems = [
    ...combined
      .filter((group) => !combinations.some((c) => isSameSet(c.fromDefinitionIndices, group)))
      .map((group) => `APART ${name}: definitions ${group.map((index) => index + 1).join(', ')}`),
    ...combinations.flatMap(({ english, fromDefinitionIndices, separately = [] }) => [
      ...(combined.some((group) => isSameSet(group, fromDefinitionIndices))
        ? []
        : [`COMBINED ${name}: “${english}”`]),
      ...(separately.length === fromDefinitionIndices.length
        ? []
        : [`NOT SEPARATELY ${name}: “${english}”`]),
    ]),
  ];

  const uncommonAt = meanings.flatMap(({ fromDefinitionIndices }, at) =>
    fromDefinitionIndices.some((index) => uncommon.includes(index)) ? [at] : [],
  );
  const uncommonProblems = uncommonAt.flatMap((at) => {
    const { english } = meanings[at] ?? { english: '' };
    const isLast = meanings.slice(at).every((_, later) => uncommonAt.includes(at + later));
    return [
      ...(english.startsWith('(') ? [] : [`UNLABELED ${name}: “${english}”`]),
      ...(isLast ? [] : [`TOO EARLY ${name}: “${english}”`]),
    ];
  });

  const rowProblems = request.meanings.flatMap(({ english }, index) =>
    meanings.some((each) => each.fromRowIndex === index && each.english === english)
      ? []
      : [`REWORDED ${name}: “${english}”`],
  );

  const lines = [
    `${name}:`,
    ...meanings.flatMap(
      ({ english, preposition, fromRowIndex, fromDefinitionIndices, separately = [], note }) => [
        `  ${english} [${preposition}] from ${[
          ...(fromRowIndex === undefined ? [] : [`line ${fromRowIndex + 1}`]),
          ...fromDefinitionIndices.map((index) => `definition ${index + 1}`),
        ].join(', ')}${note === undefined ? '' : ` | ${note}`}`,
        ...separately.map((one) => `    ${one.definitionIndex + 1}: ${one.english}`),
      ],
    ),
  ];
  return {
    problems: [
      ...wrongPrepositions,
      ...definitionProblems,
      ...combinationProblems,
      ...uncommonProblems,
      ...rowProblems,
    ],
    lines,
  };
}
