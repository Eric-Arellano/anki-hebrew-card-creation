import { beforeEach, vi } from 'vitest';

// The values `src/env.ts` defines, so a module that reads them imports in any test.
vi.mock('$app/env/private', () => ({
  ANTHROPIC_API_KEY: 'test-key',
  FORVO_DOWNLOADS: '/nonexistent/forvo-downloads',
  DICTIONARY_DIR: '/nonexistent/dictionary',
  SANDBOX_URL: undefined,
  SANDBOX_CLAUDE: 'on',
}));

// No test reaches the network. A test that needs `fetch` stubs its own over this one, and
// `unstubGlobals` in vite.config.ts puts this one back afterwards.
beforeEach(() => {
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    throw new Error(`fetch(${String(input)}) was called without a mock`);
  });
});

// Shortcuts read as a Mac writes them, as in the screenshots, whatever machine runs the tests.
beforeEach(() => {
  if (typeof document === 'undefined') return;
  vi.stubGlobal(
    'navigator',
    Object.create(navigator, {
      userAgent: {
        value:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
      },
    }),
  );
});

// jsdom lays out and animates nothing, so it leaves these out.
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView ??= () => {};
  Element.prototype.animate ??= () => ({}) as Animation;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
