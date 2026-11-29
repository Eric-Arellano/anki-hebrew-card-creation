// `npm run snapshot-note-type`: copies the note type's card templates and Styling from Anki into
// `src/lib/anki/note-type/`, to commit. It only reads Anki.
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import {
  hashPart,
  recordVersions,
  STYLING_FILE,
  snapshotFiles,
  staleTemplateFiles,
  VERSIONS_FILE,
} from '#lib/anki/note-type-snapshot.ts';
import { NOTE_TYPE } from '#lib/note-type.ts';
import { anki } from '#lib/server/anki/connection.ts';

const folder = new URL('../src/lib/anki/note-type/', import.meta.url);
const versionsUrl = new URL(VERSIONS_FILE, folder);

async function readVersions(): Promise<Record<string, string[]>> {
  try {
    const text = await readFile(versionsUrl, 'utf8');
    return z.record(z.string(), z.array(z.string())).parse(JSON.parse(text));
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return {};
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
const previous = await readVersions();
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
