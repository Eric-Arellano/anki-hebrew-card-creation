import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import type { Graded } from '../graded.ts';
import type { SuggestCase } from './cases.ts';

// Only the production context has a right answer to grade, and only in some cases.
function productionContextProblems(
  { request, productionContext: expected }: SuggestCase,
  productionContext: string | undefined,
): string[] {
  if (expected === 'blank' && productionContext !== undefined) {
    return [`UNWANTED ${request.word}: production context: ${productionContext}`];
  }
  if (expected === 'written' && productionContext === undefined) {
    return [`MISSED ${request.word}: production context`];
  }
  return [];
}

export function gradeSuggestions(
  suggestCase: SuggestCase,
  { examples = [], productionContext, readingContext }: Suggestions,
): Graded {
  const { request, homographs } = suggestCase;
  const lines = [
    `${request.word}:`,
    ...examples.map(({ hebrew, english }) => `  ${hebrew} | ${english}`),
    `  Production context: ${productionContext ?? '(none)'}`,
    ...(homographs.length === 0 ? [] : [`  Reading context: ${readingContext ?? '(none)'}`]),
  ];
  return { problems: productionContextProblems(suggestCase, productionContext), lines };
}
