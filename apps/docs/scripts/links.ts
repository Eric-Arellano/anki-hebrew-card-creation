// Reads the built site's HTML, not its Markdown, so a check sees each link where a browser does:
// after Starlight has added the base path to its own links, and on pages that aren't Starlight's.
// The HTML is Astro's output, so a few regular expressions read it, with no parser to install.

export type Page = { path: string; html: string };

export type BrokenLink = { page: string; href: string; reason: string };

export type LinkReport = {
  broken: BrokenLink[];
  // Each outside URL, without its `#anchor`, and the pages that link to it.
  external: Map<string, string[]>;
};

const OPEN_TAG =
  /<[a-zA-Z][\w:-]*(?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*\/?>/g;
const ATTRIBUTE = /\s([^\s"'>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
// Their text isn't markup, so a `<a href>` in a script's string is no link.
const NOT_MARKUP = /<!--[\s\S]*?-->|(<(script|style)\b[^>]*>)[\s\S]*?<\/\2\s*>/gi;
const ENTITY = /&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos));/gi;
const NAMED_ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeEntities(value: string): string {
  return value.replace(ENTITY, (_, decimal, hex, name) =>
    decimal || hex
      ? String.fromCodePoint(Number.parseInt(decimal ?? hex, decimal ? 10 : 16))
      : NAMED_ENTITIES[name.toLowerCase()],
  );
}

function tags(html: string): Map<string, string>[] {
  return [...html.replace(NOT_MARKUP, '$1').matchAll(OPEN_TAG)].map(
    ([tag]) =>
      new Map(
        [...tag.matchAll(ATTRIBUTE)].map(([, name, double, single, bare]) => [
          name.toLowerCase(),
          decodeEntities(double ?? single ?? bare),
        ]),
      ),
  );
}

export function linksIn(html: string): string[] {
  return tags(html).flatMap((tag) => {
    // Starlight's 404 page names `404/` as its canonical URL, a file GitHub Pages never has. A
    // canonical URL is for search engines, and a learner never follows one.
    if (tag.get('rel') === 'canonical') return [];
    const srcset = (tag.get('srcset') ?? '')
      .split(',')
      .map((candidate) => candidate.trim().split(/\s+/)[0])
      .filter(Boolean);
    return [tag.get('href'), tag.get('src'), ...srcset].filter((link) => link !== undefined);
  });
}

export function idsIn(html: string): Set<string> {
  return new Set(tags(html).flatMap((tag) => tag.get('id') ?? []));
}

// The URL a built file is served at: `studying/index.html` at `studying/`.
function pageUrl(root: URL, path: string): URL {
  return new URL(path.replace(/(^|\/)index\.html$/, '$1'), root);
}

// The built file a URL under the root serves, if any. GitHub Pages serves `studying/index.html` at
// `studying/`, and redirects `studying` there.
function fileAt(root: URL, url: URL, files: ReadonlySet<string>): string | undefined {
  const path = decodePercent(url.pathname.slice(root.pathname.length));
  const candidates =
    path === '' || path.endsWith('/') ? [`${path}index.html`] : [path, `${path}/index.html`];
  return candidates.find((candidate) => files.has(candidate));
}

function decodePercent(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

type Site = { root: URL; files: ReadonlySet<string>; idsByPage: ReadonlyMap<string, Set<string>> };

type Classified =
  | { kind: 'fine' }
  | { kind: 'external'; url: string }
  | { kind: 'broken'; reason: string };

function classify(site: Site, pagePath: string, href: string): Classified {
  const { root } = site;
  const base = pageUrl(root, pagePath);
  if (!URL.canParse(href, base)) return { kind: 'broken', reason: 'is not a valid URL' };
  const url = new URL(href, base);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { kind: 'fine' };
  if (url.origin !== root.origin) return { kind: 'external', url: url.href.replace(/#.*/, '') };
  if (!`${url.pathname}/`.startsWith(root.pathname)) {
    return { kind: 'broken', reason: `leads outside the site, which is under ${root.pathname}` };
  }
  const file = fileAt(root, url, site.files);
  if (!file) return { kind: 'broken', reason: 'leads to no page or file' };
  const anchor = decodePercent(url.hash.slice(1));
  const ids = site.idsByPage.get(file);
  if (anchor && ids && !ids.has(anchor)) {
    return { kind: 'broken', reason: `has no #${anchor} on ${file}` };
  }
  return { kind: 'fine' };
}

// `root` is the site's URL with its base path, ending in `/`. `files` is every built file's path
// under it, and `pages` the HTML ones, read.
export function checkLinks(
  root: URL,
  files: ReadonlySet<string>,
  pages: readonly Page[],
): LinkReport {
  const site = {
    root,
    files,
    idsByPage: new Map(pages.map((page) => [page.path, idsIn(page.html)])),
  };
  const links = pages.flatMap((page) =>
    [...new Set(linksIn(page.html))].map((href) => ({
      page: page.path,
      href,
      ...classify(site, page.path, href),
    })),
  );
  const broken = links.flatMap((link) =>
    link.kind === 'broken' ? [{ page: link.page, href: link.href, reason: link.reason }] : [],
  );
  const external = Map.groupBy(
    links.flatMap((link) => (link.kind === 'external' ? [link] : [])),
    (link) => link.url,
  );
  return {
    broken,
    external: new Map(
      [...external].map(([url, linking]) => [url, [...new Set(linking.map((link) => link.page))]]),
    ),
  };
}

export type ExternalResult = { status: number } | { error: string };

// Only a page that says it's gone fails the check. Many sites refuse a script (401, 403, 429) or
// fail for a moment (5xx, a timeout), and neither means the link is wrong, so those only warn.
export function verdict(result: ExternalResult): 'ok' | 'broken' | 'unsure' {
  if ('error' in result) return 'unsure';
  if (result.status < 400) return 'ok';
  if (result.status === 404 || result.status === 410) return 'broken';
  return 'unsure';
}
