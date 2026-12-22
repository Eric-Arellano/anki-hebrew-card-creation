// Reads the built site's HTML, not its Markdown, so a check sees each link where a browser does:
// after Starlight has added the base path to its own links, and on pages that aren't Starlight's.
// The HTML is Astro's output, so a few regular expressions read it, with no parser to install.

export type Page = { path: string; html: string };

export type BrokenLink = { page: string; href: string; reason: string };

export type SiteLinkReport = {
  brokenLinks: BrokenLink[];
  // Each outside URL, without its `#anchor`, and the pages that link to it.
  externalLinks: Map<string, string[]>;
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

function attributesOfEachTag(html: string): Map<string, string>[] {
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

export function linkTargetsInHtml(html: string): string[] {
  return attributesOfEachTag(html).flatMap((tag) => {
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

export function elementIdsInHtml(html: string): Set<string> {
  return new Set(attributesOfEachTag(html).flatMap((tag) => tag.get('id') ?? []));
}

// The URL a built file is served at: `studying/index.html` at `studying/`.
function urlServingFile(siteRoot: URL, path: string): URL {
  return new URL(path.replace(/(^|\/)index\.html$/, '$1'), siteRoot);
}

// The built file a URL under the siteRoot serves, if any. GitHub Pages serves `studying/index.html` at
// `studying/`, and redirects `studying` there.
function fileServedAt(siteRoot: URL, url: URL, files: ReadonlySet<string>): string | undefined {
  const path = decodeUriOrKeep(url.pathname.slice(siteRoot.pathname.length));
  const candidates =
    path === '' || path.endsWith('/') ? [`${path}index.html`] : [path, `${path}/index.html`];
  return candidates.find((candidate) => files.has(candidate));
}

function decodeUriOrKeep(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

type BuiltSite = {
  siteRoot: URL;
  files: ReadonlySet<string>;
  elementIdsByPage: ReadonlyMap<string, Set<string>>;
};

type LinkClassification =
  | { kind: 'resolves' }
  | { kind: 'external'; url: string }
  | { kind: 'broken'; reason: string };

function classifyLink(site: BuiltSite, pagePath: string, href: string): LinkClassification {
  const { siteRoot } = site;
  const base = urlServingFile(siteRoot, pagePath);
  if (!URL.canParse(href, base)) return { kind: 'broken', reason: 'is not a valid URL' };
  const url = new URL(href, base);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { kind: 'resolves' };
  if (url.origin !== siteRoot.origin) return { kind: 'external', url: url.href.replace(/#.*/, '') };
  if (!`${url.pathname}/`.startsWith(siteRoot.pathname)) {
    return {
      kind: 'broken',
      reason: `leads outside the site, which is under ${siteRoot.pathname}`,
    };
  }
  const file = fileServedAt(siteRoot, url, site.files);
  if (!file) return { kind: 'broken', reason: 'leads to no page or file' };
  const anchor = decodeUriOrKeep(url.hash.slice(1));
  const ids = site.elementIdsByPage.get(file);
  if (anchor && ids && !ids.has(anchor)) {
    return { kind: 'broken', reason: `has no #${anchor} on ${file}` };
  }
  return { kind: 'resolves' };
}

// `siteRoot` is the site's URL with its base path, ending in `/`. `files` is every built file's path
// under it, and `pages` the HTML ones, read.
export function checkSiteLinks(
  siteRoot: URL,
  files: ReadonlySet<string>,
  pages: readonly Page[],
): SiteLinkReport {
  const site = {
    siteRoot,
    files,
    elementIdsByPage: new Map(pages.map((page) => [page.path, elementIdsInHtml(page.html)])),
  };
  const links = pages.flatMap((page) =>
    [...new Set(linkTargetsInHtml(page.html))].map((href) => ({
      page: page.path,
      href,
      ...classifyLink(site, page.path, href),
    })),
  );
  const brokenLinks = links.flatMap((link) =>
    link.kind === 'broken' ? [{ page: link.page, href: link.href, reason: link.reason }] : [],
  );
  const externalLinksByUrl = Map.groupBy(
    links.flatMap((link) => (link.kind === 'external' ? [link] : [])),
    (link) => link.url,
  );
  return {
    brokenLinks,
    externalLinks: new Map(
      [...externalLinksByUrl].map(([url, linking]) => [
        url,
        [...new Set(linking.map((link) => link.page))],
      ]),
    ),
  };
}

// A page's path as the site serves it, such as `he/studying/`, with `` for the front page. The 404
// page has no URL of its own.
export function servedPagePaths(files: Iterable<string>): string[] {
  return [...files]
    .filter((file) => file.endsWith('.html') && file !== '404.html')
    .map((file) => file.replace(/(^|\/)index\.html$/, '$1'));
}

export function comparePublishedPaths(
  published: readonly string[],
  built: readonly string[],
): { missing: string[]; unlisted: string[] } {
  return {
    missing: published.filter((path) => !built.includes(path)),
    unlisted: built.filter((path) => !published.includes(path)),
  };
}

export type ExternalResponse = { status: number } | { error: string };

// Only a page that says it's gone fails the check. Many sites refuse a script (401, 403, 429) or
// fail for a moment (5xx, a timeout), and neither means the link is wrong, so those only warn.
export function judgeExternalResponse(response: ExternalResponse): 'reachable' | 'gone' | 'unsure' {
  if ('error' in response) return 'unsure';
  if (response.status < 400) return 'reachable';
  if (response.status === 404 || response.status === 410) return 'gone';
  return 'unsure';
}
