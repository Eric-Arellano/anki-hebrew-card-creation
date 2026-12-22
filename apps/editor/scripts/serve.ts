// `pnpm start`: serves the built page and answers its requests, until the Anki add-on does both.
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { answerApi } from '#lib/server/api.ts';
import { respondWith } from '#lib/server/node-http.ts';
import { readSettings } from '#lib/server/settings.ts';
import { answerFromBuild, readStaticBuild } from '#lib/server/static-build.ts';

// `scripts/self-update.ts` and the screenshot tests build elsewhere, as `vite.config.ts` reads it.
const buildDirectory = process.env.BUILD_DIR ?? 'build';
if (!existsSync(buildDirectory)) {
  console.error('There is no build to serve yet. Run `pnpm build` first.');
  process.exit(1);
}

const settings = readSettings(process.env);
const build = await readStaticBuild(buildDirectory);

async function answer(request: Request): Promise<Response> {
  return new URL(request.url).pathname.startsWith('/api/')
    ? answerApi(settings, request)
    : answerFromBuild(build, request);
}

const server = createServer((incoming, outgoing) => respondWith(answer, incoming, outgoing));
// The server can add and edit notes in the human's Anki, so nothing off this machine may reach it.
server.listen(Number(process.env.PORT || 3000), '127.0.0.1', () => {
  // The screenshot tests read the port from this line.
  console.log(`Listening on http://127.0.0.1:${(server.address() as AddressInfo).port}`);
});
