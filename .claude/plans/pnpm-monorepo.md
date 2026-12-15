# A pnpm monorepo for the editor, the add-on and the listening tool

## Context

The repo is a pnpm workspace. The SvelteKit editor is `apps/editor/` (`@anki-hebrew/editor`), with
its Node scripts in `scripts/` and `evals/`, and the Python half is `apps/addon/`. The first shared
package, `packages/hebrew/`, holds the Hebrew text rules. Two plans are about to grow it:
- `listening-feed.md` adds a second TypeScript tool. It needs the editor's Hebrew keys, the
  dictionary index, the Anki client and the Claude client.
- `anki-addon.md` grows the add-on, and moves what the editor's server does into its browser code.

Inside the editor, a boundary is still only a directory under `apps/editor/src/lib/` and a rule in
`AGENTS.md`, and `#lib/*` lets any file import any other. Making each shared part a package
writes the boundary into its `package.json`.

### What was established

- **`apps/editor/src/lib/` has import cycles today.**
  - `card/` imports request types from `api/ai.ts` and `api/dictionary.ts`, which import types
    back from `card/`.
  - `card/` imports the attachment types from `media/attach.ts`, which calls `api/anki.ts`.
  - `server/ai/` and `server/anki/` import `card/meanings.ts` and `card/examples.ts`.

  Each edge is either a shared type or an editor-specific prompt or read. So no cycle needs a
  package of its own to break.
- **Only `server/anki/connection.ts` reads SvelteKit's env on the Anki side.**
  `createAnkiClient` already takes its URL. `server/ai/client.ts` reads `$app/env/private` itself.
- **Neither `anki/` nor `card/` touches the DOM or Node.** Both could compile with no platform
  types at all.
- **Node strips types from a workspace package.** pnpm links one by its real path, outside
  `node_modules`, so plain Node runs `scripts/build-index.ts` through `@anki-hebrew/hebrew`.
- **vitest's types bring in Node's.** A `tsc` run that includes a package's tests therefore
  accepts a `fetch` or a `node:` import in its source.
- **The editor's scripts run in `apps/editor/`**, since pnpm runs a package's scripts there. So
  `data/` and `.env`, which stay at the root, are `../../data` (`DICTIONARY_DIRECTORY` in
  `server/dictionary/paths.ts`) and SvelteKit's `env.dir: '../..'`.
- **`apps/editor/evals/claude/env-hook.ts` is broken on `main`.** It stands in for
  `$app/env/private` without `SANDBOX_URL`, which `server/ai/client.ts` now imports, so
  `pnpm eval` fails before asking Claude anything.
- **The add-on's pytest reads the root's `tests/fixtures/` and `tests/scenarios/`**, as the
  TypeScript tests do.

## Decisions

- **A pnpm workspace laid out like foodservice-insights**: `apps/` for what runs, `packages/` for
  what they share.
  - `apps/editor/` is the SvelteKit app, with its routes, components, server, scripts and evals.
  - `apps/addon/` sits beside the editor whose build it will bundle.
  - `apps/listening/` comes later, from `listening-feed.md`.
  - `packages/` holds `hebrew`, and next `anki`, `dictionary`, `claude` and `card`, scoped
    `@anki-hebrew/`.
  - *Rejected: npm workspaces, because npm hoists every dependency to the root, so a package
    could import one it never declared. pnpm doesn't, and its catalog keeps one version of each.*
- **Split the remaining four packages now, before `anki-addon.md` starts.** Its PRs 1–5 then move
  code once, in the final layout, rather than moving it twice.
- **The packages, and what each may import**, lowest first. Each package lists the workspace
  packages it imports in its `package.json`. That writes the graph down, so a new edge shows up in
  review.
  - `hebrew`: the Hebrew text rules. It imports none of ours.
  - `anki`: Anki's own formats and our note type. That is `note-type.ts`, `anki/`, and the
    allowlisted AnkiConnect client from `server/anki/client.ts`. It imports none of ours.
  - `dictionary`: `server/dictionary/`, with the types from `api/dictionary.ts`. It imports
    `hebrew`, and `anki` for the part of speech.
  - `claude`: the Claude client, meaning `askForStructured`, `claudeAccess()` with its
    `ClaudeAccess` type from `api/ai.ts`, `SpendLimitError` and the SDK's wiring. It imports none
    of ours.
  - `card`: `card/`, plus the types it shares with the editor. Those are the request and answer
    shapes of Claude's card routes from `api/ai.ts`, and the attachment types from
    `media/attach.ts`. It imports `hebrew`, `anki` and `dictionary`.
- **Everything with one consumer stays in the editor**:
  - its components, routes, route calls (`api/`) and `media/`;
  - its copy and config: `field-help.ts`, `links.ts`, `claude-cost.ts`, `typing-pause.ts`;
  - its prompts (`server/ai/check.ts`, `suggest.ts`, `verb-meanings.ts`, `homographs.ts`);
  - its Anki reads (`existing-notes`, `same-meaning-notes`, `notes`, `status`) and `connection.ts`;
  - its server's guards, and the launch agent and self-update.

  These are also the modules `anki-addon.md` reshapes.
- **A pure package can't reach the network, the page or the disk.** `hebrew` and `card` compile
  their source with `lib: ["esnext"]` and no `types`, so a `fetch`, `document` or `node:` import
  fails `check`. Because vitest's types bring in Node's, that check is a `tsconfig.pure.json`
  that leaves the tests out, run before the package's whole `tsconfig.json`, as in
  `packages/hebrew/`. That makes `AGENTS.md`'s rule that `card/` stays pure mechanical. The other
  packages add Node's types.
- **No package imports `$app/*`.** Packages don't depend on `@sveltejs/kit`, so a package can't
  read SvelteKit's env. The caller passes in the URL, the key and the request settings.
- **Packages are TypeScript source, with no build step.** `exports` maps `./*` to `./src/*`, so an
  import names the file, as `@anki-hebrew/hebrew/normalize.ts` does. Vite compiles them for the
  editor, and Node strips their types when a script runs.
  *Rejected: `tsc` into `dist/` as in foodservice-insights, because nothing here ships as an
  image, and a build step puts a stale `dist/` between an edit and its test.*
- **Plain pnpm scripts, no Turborepo.** The root's `check` and `test` run `pnpm --recursive`, and
  its other scripts forward to the editor. Each package runs its own vitest, which matches
  `check`. *Rejected: Turborepo, because it is a dependency whose caching pays off only once tasks
  are slow.* *Rejected: one vitest run over every package through `test.projects`, because it
  splits `test` from `check` for a few seconds saved.*
- **One catalog in `pnpm-workspace.yaml`** holds every version, and each package says `catalog:`.
  `engineStrict` and `strictPeerDependencies` are on, as in foodservice-insights.
  `publicHoistPattern` hoists only `@opentelemetry/api`, which SvelteKit keeps external on purpose
  and the built server imports for the Anthropic SDK.
- **One Biome config and one `tsconfig.base.json`, at the root.** Each package's `tsconfig.json`
  extends the base. The editor's extends the base and `$app/tsconfig`.
- **Fakes ship with what they fake**, as each package's `./testing` export:
  - `fake-anki.ts` from `anki`;
  - `fake-claude.ts` from `claude`;
  - the fixture index (`apps/editor/tests/dictionary-index.ts`) from `dictionary`.
- **The fixtures and scenarios stay in the root's `tests/`**, because the add-on reads them too.
  `tests/` is the `@anki-hebrew/tests` package, which exports `./fixtures/*`. A package's tests
  import a JSON fixture as `@anki-hebrew/tests/fixtures/…`, with `@anki-hebrew/tests` in its
  `devDependencies`. A file that only needs a fixture's path, as the fixture index does, resolves
  it relative to `import.meta.url`. *Rejected: `#tests/*` pointing out of a package, because Node
  refuses an import target outside the package.*
- **The self-update and the launch agent run pnpm directly**, and are invoked as
  `pnpm run self-update`, because `pnpm self-update` is pnpm's own command. *Rejected: a
  self-update that hands over to the code it pulls, because no laptop runs the self-update yet.*
- **Each PR rewrites the paths it moves**, wherever they are named. That means `AGENTS.md`, the
  README, `.claude/`'s hooks, rules, skills and settings, and the plans in `.claude/plans/`. Then
  nothing names a path that no longer exists.
- **It lands before `anki-addon.md`'s PR 1 and `listening-feed.md`'s PR 1.**

## PR 1: packages/anki

- `note-type.ts`, `anki/` and the AnkiConnect client, with `fake-anki.ts` as `./testing`.
  `connection.ts` stays in the editor and passes `SANDBOX_URL` in.
- The allowlist's home moves. `AGENTS.md`'s hard rule, `anki-guard.sh`'s comment and the
  sandbox's `server.py` comment name the package's client, and so does the add-on's
  `tests/test_server.py`, which reads the client to compare allowlists.

## PR 2: packages/dictionary

- `server/dictionary/`, the types from `api/dictionary.ts`, and the fixture index as `./testing`.
- `build-index` becomes the package's script, still run from the root. `DICTIONARY_DIRECTORY` is
  relative to the directory a script runs in, so the package's script resolves `data/` from
  there.
- `needsIndexRebuild` watches the package's paths in place of the editor's.

## PR 3: packages/claude

- `server/ai/client.ts`, without the editor's env. `askForStructured` takes the messages client
  and its request settings from the caller. The editor reads `$app/env/private` in a module only
  its routes import, and keeps its settings.
- `fake-claude.ts` becomes `./testing`. `evals/claude/env-hook.ts` goes, if nothing else needs it,
  which also ends its missing `SANDBOX_URL`.
- The editor's prompts stay in `apps/editor/src/lib/server/ai/`.
- `AGENTS.md`'s rule that Claude is reached only from `apps/editor/src/lib/server/ai/` names the
  package and the editor's server.

## PR 4: packages/card

- `card/`, the request and answer types from `api/ai.ts` that it uses, and the attachment types
  from `media/attach.ts`. It has a pure tsconfig.
- `AGENTS.md`'s "Where code goes" lists each package, then the editor's own directories.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `just lint && just check && just test` for each PR.
- A pure package's `check` fails with a `fetch`, a `document` and a `node:` import planted in it.
- PR 2: `pnpm build-index` runs under Node while importing `@anki-hebrew/dictionary`.
- PR 3: `pnpm eval` gets as far as asking which kind to run.

## Relation to other plans

- `anki-addon.md` starts after this plan.
  - Its PRs 1–4 move the editor's Anki reads, the dictionary lookup and the prompts from the
    editor's server into its browser code. The packages they use are already shared by both
    sides.
  - PR 3's query by key splits `packages/dictionary` into the lookup, which the browser runs, and
    the SQL, which stays in Node.
  - PR 7 zips `apps/editor`'s static build into `apps/addon`.
  - PR 8 deletes the self-update and launch agent.
- `listening-feed.md` builds `apps/listening/` on `hebrew`, `anki`, `dictionary` and `claude`. Its
  old PR 1 is this plan's PR 3.
- `screenshot-tests.md`: its Playwright config and specs go under `apps/editor/`.

## Open

- **Open:** whether the add-on's Python tooling moves to a root `pyproject.toml` holding a uv
  workspace, as in foodservice-insights. That pays off only with a second Python project, and
  `listening-feed.md`'s `vocalize.py` is a single-file script.
