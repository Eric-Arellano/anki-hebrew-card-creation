import { beforeEach, vi } from 'vitest';

// No test reaches the network. A test that needs `fetch` stubs its own over this one, and
// `unstubGlobals` puts this one back afterwards.
beforeEach(() => {
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    throw new Error(`fetch(${String(input)}) was called without a mock`);
  });
});
