import { describe, expect, it } from 'vitest';
import { checkLinks, verdict } from './links.ts';

const root = new URL('https://eric-arellano.github.io/anki-hebrew-card-creation/');

const studying = {
  path: 'studying/index.html',
  html: '<h1 id="_top">Studying</h1><h2 id="tldr">tl;dr</h2><h2 id="קריאה">קריאה</h2>',
};

function check(path: string, html: string) {
  const pages = [studying, { path, html }];
  const files = new Set([...pages.map((page) => page.path), 'index.html', 'favicon.svg']);
  return checkLinks(root, files, pages);
}

function brokenIn(path: string, html: string) {
  return check(path, html).broken.map(({ href, reason }) => ({ href, reason }));
}

describe('checkLinks', () => {
  describe('a link to a page of the site', () => {
    it('passes when written relatively, under the base path, or without its slash', () => {
      const html = `
        <a href="../studying/">a</a>
        <a href="/anki-hebrew-card-creation/studying/">b</a>
        <a href="../studying">c</a>
        <a href="https://eric-arellano.github.io/anki-hebrew-card-creation/">d</a>
        <link rel="icon" href="/anki-hebrew-card-creation/favicon.svg">`;
      expect(check('voice/index.html', html).broken).toEqual([]);
    });

    it('fails when the page is missing', () => {
      expect(brokenIn('voice/index.html', '<a href="../sharing/">Sharing</a>')).toEqual([
        { href: '../sharing/', reason: 'leads to no page or file' },
      ]);
    });

    it('fails when written from the host, without the base path', () => {
      expect(brokenIn('voice/index.html', '<a href="/studying/">Studying</a>')).toEqual([
        {
          href: '/studying/',
          reason: 'leads outside the site, which is under /anki-hebrew-card-creation/',
        },
      ]);
    });
  });

  describe('a picture', () => {
    it('fails when its src or any srcset candidate is missing', () => {
      const html = `
        <img src="../_astro/hero.webp">
        <img src="../favicon.svg" srcset="../favicon.svg 1x, ../_astro/big.webp 2x">`;
      expect(brokenIn('voice/index.html', html)).toEqual([
        { href: '../_astro/hero.webp', reason: 'leads to no page or file' },
        { href: '../_astro/big.webp', reason: 'leads to no page or file' },
      ]);
    });
  });

  describe('an #anchor', () => {
    it('passes when the page has the id, percent-encoded or not', () => {
      const html =
        '<a href="#_top">top</a><a href="../studying/#tldr">a</a><a href="../studying/#%D7%A7%D7%A8%D7%99%D7%90%D7%94">b</a><a href="#">c</a><h1 id="_top">Voice</h1>';
      expect(check('voice/index.html', html).broken).toEqual([]);
    });

    it('fails when the page it leads to has no such id', () => {
      expect(brokenIn('voice/index.html', '<a href="../studying/#gone">a</a>')).toEqual([
        { href: '../studying/#gone', reason: 'has no #gone on studying/index.html' },
      ]);
    });

    it('fails when its own page has no such id', () => {
      expect(brokenIn('index.html', '<a href="#gone">a</a>')).toEqual([
        { href: '#gone', reason: 'has no #gone on index.html' },
      ]);
    });

    it('is not checked on a file that is not a page', () => {
      expect(check('index.html', '<img src="favicon.svg#icon">').broken).toEqual([]);
    });
  });

  describe('an outside link', () => {
    it('is listed once per URL without its anchor, with the pages that link to it', () => {
      const pages = [
        {
          path: 'index.html',
          html: '<a href="https://forvo.com/#a">a</a><a href="https://forvo.com/#b">b</a>',
        },
        { path: 'voice/index.html', html: '<a href="https://forvo.com/">c</a>' },
      ];
      expect(checkLinks(root, new Set(pages.map((page) => page.path)), pages)).toEqual({
        broken: [],
        external: new Map([['https://forvo.com/', ['index.html', 'voice/index.html']]]),
      });
    });

    it('skips a scheme other than http and https', () => {
      expect(check('index.html', '<a href="mailto:a@example.com">mail</a>')).toEqual({
        broken: [],
        external: new Map(),
      });
    });
  });

  describe('markup that is no link', () => {
    it('skips scripts, comments and the canonical URL', () => {
      const html = `
        <link rel="canonical" href="https://eric-arellano.github.io/anki-hebrew-card-creation/404/">
        <script>const a = '<a href="gone/">';</script>
        <!-- <a href="gone/"> -->`;
      expect(check('404.html', html).broken).toEqual([]);
    });

    it('decodes entities in an attribute', () => {
      expect(
        check('index.html', '<a href="https://example.com/?a=1&amp;b=2">a</a>').external,
      ).toEqual(new Map([['https://example.com/?a=1&b=2', ['index.html']]]));
    });
  });
});

describe('verdict', () => {
  it.each([
    [{ status: 200 }, 'ok'],
    [{ status: 404 }, 'broken'],
    [{ status: 410 }, 'broken'],
    [{ status: 403 }, 'unsure'],
    [{ status: 429 }, 'unsure'],
    [{ status: 503 }, 'unsure'],
    [{ error: 'timeout' }, 'unsure'],
  ] as const)('judges %o as %s', (result, expected) => {
    expect(verdict(result)).toBe(expected);
  });
});
