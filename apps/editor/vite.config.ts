import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { svelteTesting } from '@testing-library/svelte/vite';
import { loadEnv, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { REFUSE_FRAMING_HEADERS } from './src/lib/server/request-guard.ts';

// `.env` sits at the repo's root, for every app.
const ENV_DIRECTORY = '../..';

/** Answers `/api/` under `pnpm dev`, as `scripts/serve.ts` does for the build. */
function devApi(): Plugin {
  return {
    name: 'editor-dev-api',
    configureServer(server) {
      server.middlewares.use(async (incoming, outgoing, next) => {
        if (!incoming.url?.startsWith('/api/')) return next();
        try {
          // Through Vite on each request, so an edit to the server's code or `.env` takes effect on
          // the next one.
          const [{ answerApi }, { respondWith }, { readSettings }] = (await Promise.all(
            ['api', 'node-http', 'settings'].map((name) =>
              server.ssrLoadModule(`/src/lib/server/${name}.ts`),
            ),
          )) as [
            typeof import('./src/lib/server/api.ts'),
            typeof import('./src/lib/server/node-http.ts'),
            typeof import('./src/lib/server/settings.ts'),
          ];
          const settings = readSettings(loadEnv(server.config.mode, ENV_DIRECTORY, ''));
          await respondWith((request) => answerApi(settings, request), incoming, outgoing);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

/** Refuses framing under `pnpm dev`, as `static-build.ts` does for the build. */
function devRefuseFraming(): Plugin {
  return {
    name: 'editor-dev-refuse-framing',
    configureServer(server) {
      // Not Vite's `server.headers`, which SvelteKit leaves off the page.
      server.middlewares.use((_incoming, outgoing, next) => {
        outgoing.setHeaders(new Headers(REFUSE_FRAMING_HEADERS));
        next();
      });
    },
  };
}

export default defineConfig({
  // The server can add and edit notes in the human's Anki, so nothing off this machine may reach it.
  server: { host: '127.0.0.1' },

  // The licenses of the packages bundled into the page, which most of them ask to travel with it.
  build: { license: { fileName: 'licenses.md' } },

  plugins: [
    devRefuseFraming(),
    devApi(),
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
      // `scripts/self-update.ts` builds into `build-next/` and swaps it in only once it succeeds.
      adapter: adapter({ pages: process.env.BUILD_DIR ?? 'build' }),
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
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts', 'evals/**/*.test.ts'],
  },
});
