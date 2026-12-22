import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { svelteTesting } from '@testing-library/svelte/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The server can add and edit notes in the human's Anki, so nothing off this machine may reach it.
  // `pnpm start` sets the same host for the built server, since adapter-node defaults to 0.0.0.0.
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },

  plugins: [
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Runes mode for our code only, not libraries. Removable in Svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
      },
      // The page calls only this server, which holds the Claude key and reaches Anthropic for it. So a
      // script that got into the page can't send the key's answers, or the learner's cards, by
      // `fetch` to anywhere else.
      csp: { directives: { 'connect-src': ['self'] } },
      // `.env` sits at the repo's root, for every app.
      env: { dir: '../..' },
      // `scripts/self-update.ts` builds into `build-next/` and swaps it in only once it succeeds.
      adapter: adapter({ out: process.env.BUILD_DIR ?? 'build' }),
    }),
    // Resolves Svelte's browser build under Vitest and unmounts components after each test.
    svelteTesting(),
  ],
  test: {
    expect: { requireAssertions: true },
    // Only print logs for tests that fail.
    silent: 'passed-only',
    // Component tests opt into jsdom with a `@vitest-environment jsdom` comment.
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    // Undoes every `vi.stubGlobal` after each test, so one test's `fetch` mock can't leak.
    unstubGlobals: true,
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
  },
});
