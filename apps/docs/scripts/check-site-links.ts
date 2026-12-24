// Checks every link, picture and `#anchor` in the built site, and that every published URL still
// leads to a page, so a moved or renamed page fails before it ships. With
// `--include-external-links` it also asks each outside site for its page:
// `pnpm site:check-external-links` runs that by hand, never in `pnpm test` or a deploy, since tests
// stay off the network and a site that is down for a minute shouldn't stop one.
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import config from '../astro.config.ts';
import { PUBLISHED_PATHS } from './published-paths.ts';
import {
  checkSiteLinks,
  comparePublishedPaths,
  type ExternalResponse,
  judgeExternalResponse,
  type Page,
  servedPagePaths,
} from './site-links.ts';

const { values: flags } = parseArgs({
  options: { 'include-external-links': { type: 'boolean', default: false } },
});

if (!config.site || !config.base || !config.outDir) {
  throw new Error('astro.config.ts must set site, base and outDir');
}
const siteRoot = new URL(config.base.replace(/\/?$/, '/'), config.site);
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

const { brokenLinks, externalLinks } = checkSiteLinks(siteRoot, files, pages);
for (const { page, href, reason } of brokenLinks) console.error(`${page}: ${href} ${reason}`);

const { missing, unlisted } = comparePublishedPaths(PUBLISHED_PATHS, servedPagePaths(files));
for (const path of missing) {
  console.error(`/${path} is published but gone. Add a redirect to astro.config.ts.`);
}
for (const path of unlisted) {
  console.error(`/${path} is a new page. Add it to scripts/published-paths.ts.`);
}

const goneExternalLinks = flags['include-external-links']
  ? await checkExternalLinks(externalLinks)
  : 0;
const failures = brokenLinks.length + missing.length + unlisted.length + goneExternalLinks;
if (failures > 0) {
  console.error(`${failures} problem(s).`);
  process.exit(1);
}
console.log(
  `Every link in ${pages.length} page(s) leads somewhere` +
    (flags['include-external-links'] ? `, ${externalLinks.size} outside link(s) included.` : '.'),
);

async function checkExternalLinks(urls: Map<string, string[]>): Promise<number> {
  const results = await Promise.all(
    [...urls].map(async ([url, linkedFrom]) => ({
      url,
      linkedFrom,
      response: await requestStatus(url),
    })),
  );
  let goneCount = 0;
  for (const { url, linkedFrom, response } of results) {
    const judgement = judgeExternalResponse(response);
    if (judgement === 'reachable') continue;
    const detail =
      'status' in response ? `answered ${response.status}` : `failed: ${response.error}`;
    const line = `${linkedFrom.join(', ')}: ${url} ${detail}`;
    if (judgement === 'gone') {
      goneCount++;
      console.error(line);
    } else {
      console.warn(`${line} (may be fine: check it in a browser)`);
    }
  }
  return goneCount;
}

// HEAD first, since it skips the body, then GET, since some servers refuse or mishandle HEAD.
async function requestStatus(url: string): Promise<ExternalResponse> {
  const head = await fetchStatus(url, 'HEAD');
  return 'status' in head && head.status < 400 ? head : fetchStatus(url, 'GET');
}

async function fetchStatus(url: string, method: 'HEAD' | 'GET'): Promise<ExternalResponse> {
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
