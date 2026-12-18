// `pnpm listening <command>` from the repo's root. pnpm runs this in `apps/listening/`, so a path
// the human gives is resolved against `INIT_CWD`, where they typed it.

import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { AnkiError, createAnkiClient } from '@anki-hebrew/anki/client.ts';
import { DictionaryUnavailableError, withDictionary } from '@anki-hebrew/dictionary/lookup.ts';
import { DICTIONARY_DIRECTORY, DICTIONARY_PATHS } from '@anki-hebrew/dictionary/paths.ts';
import { coverageOf, formatCoverage, knownWords, parseWordList } from './coverage.ts';
import { lemmaLookup } from './io/lemmas.ts';
import { readDeck } from './io/vocab.ts';

const USAGE = 'Usage: pnpm listening coverage <file>';
const SNAPSHOT_PATH = join(DICTIONARY_DIRECTORY, 'listening', 'deck.json');
const WORDS_WITHOUT_CARDS_PATH = '../../episodes/known-without-cards.txt';

async function coverage(file: string): Promise<void> {
  const text = await readFile(resolve(process.env.INIT_CWD ?? process.cwd(), file), 'utf8');
  const wordsWithoutCards = parseWordList(await readFile(WORDS_WITHOUT_CARDS_PATH, 'utf8'));
  const deck = await readDeck(createAnkiClient('http://127.0.0.1:8765'), SNAPSHOT_PATH);
  if (deck.fromSnapshot) {
    console.log(`Anki isn't open, so this uses your deck as of ${deck.savedAt.slice(0, 10)}.`);
  }
  withDictionary(DICTIONARY_PATHS, (db, staleIndex) => {
    if (staleIndex)
      console.log('The dictionary changed since it was indexed. Run pnpm build-index.');
    const lemmasOf = lemmaLookup(db);
    const known = knownWords(deck.knownWords, wordsWithoutCards, lemmasOf);
    console.log(formatCoverage(coverageOf(text, lemmasOf, known)));
  });
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'coverage' && args.length === 1 && args[0] !== undefined) {
    await coverage(args[0]);
  } else {
    console.error(USAGE);
    process.exitCode = 1;
  }
} catch (error) {
  if (!(error instanceof AnkiError || error instanceof DictionaryUnavailableError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
