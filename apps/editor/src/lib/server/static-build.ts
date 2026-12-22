// The built page, held in memory. No request path reaches the disk, and a server that is running
// while `scripts/self-update.ts` swaps the build keeps serving the one it started with.
import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative, sep } from 'node:path';
import { REFUSE_FRAMING_HEADERS, whyRequestIsRefused } from './request-guard.ts';

const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

type BuiltFile = { bytes: Uint8Array<ArrayBuffer>; contentType: string };

/** Each file of a build, by the path the page asks for it at. */
export type StaticBuild = ReadonlyMap<string, BuiltFile>;

export async function readStaticBuild(directory: string): Promise<StaticBuild> {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
  return new Map(
    await Promise.all(
      files.map(async (file): Promise<[string, BuiltFile]> => {
        const path = `/${relative(directory, file).split(sep).join('/')}`;
        const contentType = CONTENT_TYPES[extname(file)] ?? 'application/octet-stream';
        return [path === '/index.html' ? '/' : path, { bytes: await readFile(file), contentType }];
      }),
    ),
  );
}

export function answerFromBuild(build: StaticBuild, request: Request): Response {
  const refusalReason = whyRequestIsRefused(request);
  if (refusalReason !== undefined) return new Response(refusalReason, { status: 403 });

  const path = new URL(request.url).pathname;
  const file = build.get(path);
  if (file === undefined || !['GET', 'HEAD'].includes(request.method)) {
    return new Response('Not found', { status: 404 });
  }
  return new Response(request.method === 'HEAD' ? null : file.bytes, {
    headers: {
      ...REFUSE_FRAMING_HEADERS,
      'Content-Type': file.contentType,
      'X-Content-Type-Options': 'nosniff',
      // SvelteKit names these for their contents. Anything else may change with the next build.
      'Cache-Control': path.startsWith('/_app/immutable/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    },
  });
}
