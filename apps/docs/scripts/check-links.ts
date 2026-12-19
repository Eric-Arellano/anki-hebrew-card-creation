// Checks every link, picture and `#anchor` in the built site, so a moved or renamed page fails
// before it ships. With `--external` it also asks each outside site for its page: `pnpm site:links`
// runs that by hand, never in `pnpm test` or a deploy, since tests stay off the network and a site
// that is down for a minute shouldn't stop one.
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import config from '../astro.config.ts';
import { checkLinks, type ExternalResult, type Page, verdict } from './links.ts';

const { values: flags } = parseArgs({ options: { external: { type: 'boolean', default: false } } });

if (!config.site || !config.base || !config.outDir) {
  throw new Error('astro.config.ts must set site, base and outDir');
}
const root = new URL(config.base.replace(/\/?$/, '/'), config.site);
const outDir = config.outDir;

const files = new Set(
  (await readdir(outDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(outDir, join(entry.parentPath, entry.name))),
);
const pages: Page[] = await Promise.all(
  [...files]
    .filter((path) => path.endsWith('.html'))
    .map(async (path) => ({ path, html: await readFile(join(outDir, path), 'utf8') })),
);
if (pages.length === 0) throw new Error(`No pages in ${outDir}. Build the site first.`);

const { broken, external } = checkLinks(root, files, pages);
for (const { page, href, reason } of broken) console.error(`${page}: ${href} ${reason}`);

const externalBroken = flags.external ? await checkExternal(external) : 0;
const failures = broken.length + externalBroken;
if (failures > 0) {
  console.error(`${failures} broken link(s).`);
  process.exit(1);
}
console.log(
  `Every link in ${pages.length} page(s) leads somewhere` +
    (flags.external ? `, ${external.size} outside link(s) included.` : '.'),
);

async function checkExternal(urls: Map<string, string[]>): Promise<number> {
  const results = await Promise.all(
    [...urls].map(async ([url, linkedFrom]) => ({ url, linkedFrom, result: await request(url) })),
  );
  let brokenCount = 0;
  for (const { url, linkedFrom, result } of results) {
    const outcome = verdict(result);
    if (outcome === 'ok') continue;
    const detail = 'status' in result ? `answered ${result.status}` : `failed: ${result.error}`;
    const line = `${linkedFrom.join(', ')}: ${url} ${detail}`;
    if (outcome === 'broken') {
      brokenCount++;
      console.error(line);
    } else {
      console.warn(`${line} (may be fine: check it in a browser)`);
    }
  }
  return brokenCount;
}

// HEAD first, since it skips the body, then GET, since some servers refuse or mishandle HEAD.
async function request(url: string): Promise<ExternalResult> {
  const head = await attempt(url, 'HEAD');
  return 'status' in head && head.status < 400 ? head : attempt(url, 'GET');
}

async function attempt(url: string, method: 'HEAD' | 'GET'): Promise<ExternalResult> {
  try {
    const response = await fetch(url, {
      method,
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
      // Some sites refuse a request that names no browser.
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-check)' },
    });
    await response.body?.cancel();
    return { status: response.status };
  } catch (error) {
    return {
      error: error instanceof Error ? (error.cause?.toString() ?? error.message) : `${error}`,
    };
  }
}
