import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    expect: { requireAssertions: true },
    setupFiles: ['./tests/setup.ts'],
    unstubGlobals: true,
  },
});
