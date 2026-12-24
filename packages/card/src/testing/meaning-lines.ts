import { withWordingSwapped } from '../meanings/claudes-wording.ts';
import type { OfferedLine } from '../meanings/line.ts';

// Wiktionary's definitions, as the dictionary gives them for אָמַר.
export const TO_SAY = 'to say, tell';
export const TO_MEAN = 'to mean';

export function offered(definition: string, line: Partial<OfferedLine> = {}): OfferedLine {
  return {
    english: definition,
    key: definition,
    definitions: [definition],
    checked: false,
    ...line,
  };
}

// As Claude made the first of two lines of “to say, tell”.
export const toSay = offered(TO_SAY, {
  english: 'to say',
  claude: { english: 'to say' },
  otherWording: { source: 'wiktionary', english: TO_SAY },
});

export function swap(line: OfferedLine): OfferedLine {
  return withWordingSwapped([line], line)[0] as OfferedLine;
}
