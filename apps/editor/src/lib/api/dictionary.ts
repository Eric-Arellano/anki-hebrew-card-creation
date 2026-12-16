// Our `/api/lookup` endpoint: the browser's one way to call it.

import type { DictionaryLookup } from '@anki-hebrew/dictionary/types.ts';
import { getJson } from '#lib/api/http.ts';

export function fetchDictionaryLookup(word: string): Promise<DictionaryLookup> {
  return getJson(`/api/lookup?word=${encodeURIComponent(word)}`);
}
