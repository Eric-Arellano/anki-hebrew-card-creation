// `pnpm snapshot-note-type`: copies the note type's card templates and Styling from Anki into
// `src/note-type/`, to commit. It only reads Anki.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createAnkiClient } from '../src/client.ts';
import { NOTE_TYPE } from '../src/note-type.ts';
import {
  hashPart,
  parseVersions,
  recordVersions,
  STYLING_FILE,
  snapshotFiles,
  staleTemplateFiles,
  VERSIONS_FILE,
} from '../src/note-type-snapshot.ts';

const anki = createAnkiClient('http://127.0.0.1:8765');
const folder = new URL('../src/note-type/', import.meta.url);
const versionsUrl = new URL(VERSIONS_FILE, folder);

async function readIfExists(url: URL): Promise<string | undefined> {
  try {
    return await readFile(url, 'utf8');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
}

const [templates, { css }] = await Promise.all([
  anki('modelTemplates', { modelName: NOTE_TYPE }),
  anki('modelStyling', { modelName: NOTE_TYPE }),
]);
const snapshot = snapshotFiles(templates, css);
const hashes = Object.fromEntries(
  await Promise.all(
    Object.entries(snapshot).map(async ([file, text]) => [file, await hashPart(text)] as const),
  ),
);
const previous = parseVersions(await readIfExists(versionsUrl));
const changed = Object.entries(hashes)
  .filter(([file, hash]) => !previous[file]?.includes(hash))
  .map(([file]) => file);

await mkdir(folder, { recursive: true });
const stale = staleTemplateFiles(await readdir(folder), snapshot);
await Promise.all([
  ...Object.entries(snapshot).map(([file, text]) => writeFile(new URL(file, folder), text)),
  ...stale.map((file) => rm(new URL(file, folder))),
  writeFile(versionsUrl, `${JSON.stringify(recordVersions(previous, hashes), null, 2)}\n`),
]);

console.log(
  `Snapshotted ${Object.keys(templates).length} card types and ${STYLING_FILE} from "${NOTE_TYPE}".`,
);
console.log(
  changed.length === 0
    ? 'Nothing changed since the last snapshot.'
    : `New versions: ${changed.join(', ')}.`,
);
if (stale.length > 0) console.log(`Removed: ${stale.join(', ')}.`);
