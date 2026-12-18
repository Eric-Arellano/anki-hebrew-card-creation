// The id of each input the save bar can name, whether it is still needed or Claude found a problem
// in it. Each such input takes its id from here, so renaming one can't leave a link pointing at
// nothing. A required input and a field share a key where they are the same input, like `gender`.

import type { FieldKey } from '@anki-hebrew/anki/note-type.ts';
import type { NeededInput } from '@anki-hebrew/card/draft.ts';

export type LinkedInput = NeededInput | FieldKey;

export function inputId(input: LinkedInput): string {
  return `field-${input}`;
}
