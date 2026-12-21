// Our `/api/dictionary/` endpoint: the browser's one way to ask the index.

import type { QueryEntries } from '@anki-hebrew/dictionary/entries.ts';
import { postJsonForReply } from '#lib/api/http.ts';

/** The index, asked through our route, for `lookUp` to look words up in. */
export const dictionaryIndex: QueryEntries = (query) =>
  postJsonForReply('/api/dictionary/entries', query);
