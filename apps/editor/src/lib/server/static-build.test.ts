import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { answerFromBuild, readStaticBuild, type StaticBuild } from './static-build.ts';

const HOST = '127.0.0.1:3000';
const PAGE = '<!doctype html><title>Card helper</title>';
const SCRIPT_PATH = '/_app/immutable/entry/start.Cze9O6Ga.js';
let build: StaticBuild;
let directory: string;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'static-build-'));
  await mkdir(join(directory, '_app/immutable/entry'), { recursive: true });
  await writeFile(join(directory, 'index.html'), PAGE);
  await writeFile(join(directory, SCRIPT_PATH), 'export {};');
  build = await readStaticBuild(directory);
});

afterAll(() => rm(directory, { recursive: true }));

function answer(path: string, { method = 'GET', host = HOST } = {}) {
  return answerFromBuild(
    build,
    new Request(`http://${HOST}${path}`, { method, headers: { host } }),
  );
}

describe('answerFromBuild', () => {
  test.each(['/', '/?from=bookmark'])(
    'serves the page at %s, checked for a new build each time and never framed',
    async (path) => {
      const response = answer(path);
      expect(await response.text()).toBe(PAGE);
      expect(Object.fromEntries(response.headers)).toEqual({
        'cache-control': 'no-cache',
        'content-security-policy': "frame-ancestors 'none'",
        'content-type': 'text/html; charset=utf-8',
        'x-content-type-options': 'nosniff',
      });
    },
  );

  test('serves a script as one, cached for good since its name changes with its contents', async () => {
    const response = answer(SCRIPT_PATH);
    expect(await response.text()).toBe('export {};');
    expect(response.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(response.headers.get('cache-control')).toContain('immutable');
  });

  test('answers HEAD without the bytes', async () => {
    const response = answer('/', { method: 'HEAD' });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
  });

  test.each(['/nothing', '/_app', '/%2e%2e%2fpackage.json'])('answers 404 to %s', (path) => {
    expect(answer(path).status).toBe(404);
  });

  test('refuses a name rebound to this machine', () => {
    expect(answer('/', { host: 'evil.example' }).status).toBe(403);
  });
});
