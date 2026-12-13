# A pnpm monorepo for the editor, the add-on and the listening tool

## Context

The repo is one npm project. The SvelteKit editor lives in `src/`, with its Node scripts in
`scripts/` and `evals/`, and the Python half lives in `addon/`. Two plans are about to grow it:
- `listening-feed.md` adds a second TypeScript tool. It needs the editor's Hebrew keys, the
  dictionary index, the Anki client and the Claude client.
- `anki-addon.md` grows the add-on, and moves what the editor's server does into its browser code.

Today a boundary is only a directory under `src/lib/` and a rule in `AGENTS.md`, and `#lib/*` lets
any file import any other. A pnpm workspace, like the one in my foodservice-insights repo, makes
each shared part a package whose `package.json` names what it imports.

### What was established

- **`src/lib/` has import cycles today.**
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
- **My partner's laptop updates itself** with `scripts/self-update.ts`. Once a day, it pulls, runs
  `npm ci`, builds into `build-next/` at the root, swaps it in and restarts. Its launch agent runs
  `npm start` at the repo root.

  The steps that run after the pull are the old copy's. So on the day a change of layout lands,
  yesterday's self-update runs against it. On a pnpm tree, `npm ci` fails for want of
  `package-lock.json`. It fails safely, leaving the app as it was, but it stays stuck there.
- **Node 25 dropped Corepack**, and my Mac runs Node 26. `npm exec pnpm@<version>` needs only
  npm, which every Node install has.
- **The add-on's pytest reads the root's `tests/fixtures/` and `tests/scenarios/`**, as the
  TypeScript tests do.
- **Node refuses to strip types from a file under `node_modules`.** pnpm links a workspace package
  by its real path, so a package's `.ts` should still run under Node. PR 4 confirms this.

## Decisions

- **A pnpm workspace laid out like foodservice-insights**: `apps/` for what runs, `packages/` for
  what they share.
  - `apps/editor/` is the SvelteKit app, with its routes, components, server, scripts and evals.
  - `apps/addon/` is today's `addon/`. It sits beside the editor whose build it will bundle.
  - `apps/listening/` comes later, from `listening-feed.md`.
  - `packages/` holds `hebrew`, `anki`, `dictionary`, `claude` and `card`, scoped
    `@anki-hebrew/`.
  - *Rejected: npm workspaces, because npm hoists every dependency to the root, so a package
    could import one it never declared. pnpm doesn't, and its catalog keeps one version of each.*
- **Split all five packages now, before `anki-addon.md` starts.** Its PRs 1–5 then move code once,
  in the final layout, rather than moving it twice.
- **The packages, and what each may import**, lowest first. Each package lists the workspace
  packages it imports in its `package.json`. That writes the graph down, so a new edge shows up in
  review.
  - `hebrew`: `src/lib/hebrew/`. It imports none of ours.
  - `anki`: Anki's own formats and our note type. That is `note-type.ts`, `anki/`, and the
    allowlisted AnkiConnect client from `server/anki/client.ts`. It imports none of ours.
  - `dictionary`: `server/dictionary/`, with the types from `api/dictionary.ts`. It imports
    `hebrew`, and `anki` for the part of speech.
  - `claude`: the Claude client, meaning `askForStructured`, `ClaudeAccess`, `SpendLimitError` and
    the SDK's wiring. It imports none of ours.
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
  with `lib: ["esnext"]` and no `types`, so a `fetch`, `document` or `node:` import fails `check`.
  That makes `AGENTS.md`'s rule that `card/` stays pure mechanical. The other packages add Node's
  types.
- **No package imports `$app/*`.** Packages don't depend on `@sveltejs/kit`, so a package can't
  read SvelteKit's env. The caller passes in the URL, the key and the request settings.
- **Packages are TypeScript source, with no build step.** `exports` point at `src/*.ts`. Vite
  compiles them for the editor, and Node strips their types when a script runs.
  *Rejected: `tsc` into `dist/` as in foodservice-insights, because nothing here ships as an
  image, and a build step puts a stale `dist/` between an edit and its test.*
- **Plain pnpm scripts, no Turborepo.** Root scripts fan out with `pnpm -r`, and every task takes
  seconds. *Rejected: Turborepo, because it is a dependency whose caching pays off only once tasks
  are slow.*
- **One catalog in `pnpm-workspace.yaml`** holds every version, and each package says `catalog:`.
  `engineStrict` and `strictPeerDependencies` are on, as in foodservice-insights.
- **One Biome config and one `tsconfig.base.json`, at the root.** Each package's `tsconfig.json`
  extends the base. The editor's extends the base and `$app/tsconfig`.
- **Fakes ship with what they fake**, as each package's `./testing` export:
  - `fake-anki.ts` from `anki`;
  - `fake-claude.ts` from `claude`;
  - the fixture index (`tests/dictionary-index.ts`) from `dictionary`.

  The fixtures and scenarios stay at the root, in `tests/fixtures/` and `tests/scenarios/`,
  because the add-on reads them too.
- **Root commands keep their names.** `lint`, `check`, `test`, `dev`, `sandbox`, `build-index` and
  `eval` all run from the root, so `AGENTS.md`'s verify line becomes
  `pnpm lint && pnpm check && pnpm test`. `start` and `self-update` must also run under plain
  `npm`, because my partner's launch agent calls `npm start` and `npm run self-update` at the root.
- **The self-update hands over to the code it pulls.** After `git pull`, it runs the pulled
  checkout's own install, build and restart, not its own. A change of layout or of package manager
  then ships in the commit that makes it, so only PR 1 has to reach my partner's laptop the old
  way.
  - The pulled code installs with `npm exec pnpm@<version>`, taking the version from
    `packageManager` in its `package.json`. The laptop needs nothing new.
  - *Rejected: Corepack, because Node 25 dropped it.*
  - *Rejected: installing pnpm on the laptop by hand, because it is one more thing for me to set
    up there.*
- **Each PR rewrites the paths it moves**, wherever they are named. That means `AGENTS.md`, the
  README, `.claude/`'s hooks, rules, skills and settings, and the plans in `.claude/plans/`. Then
  nothing names a path that no longer exists.
- **It lands after `dev-sandbox.md`'s PR 1**, which is in flight on `dev-sandbox-pr1`. It lands
  before `anki-addon.md`'s PR 1 and `listening-feed.md`'s PR 1.

## PR 1: The self-update hands over to the pulled code

- `scripts/self-update.ts` fetches and pulls, then runs the pulled checkout's
  `npm run self-update` with the commit it pulled from. That second run installs, builds, reindexes
  if needed and restarts, and `needsIndexRebuild` compares against the commit it was given.
- No change of tooling yet. The PR has to reach my partner's laptop, and run there once, before
  PR 2 lands.

## PR 2: pnpm in place of npm

- `pnpm-workspace.yaml` with the catalog, `packageManager` pinned, and `pnpm-lock.yaml` in place
  of `package-lock.json`. The layout doesn't change yet: the root is still the one package.
- The self-update installs with `npm exec pnpm@<version>`.
- CI installs pnpm with its setup action, pinned by SHA like the others, and runs
  `pnpm install --frozen-lockfile`.
- `npm run` becomes `pnpm` in `.claude/settings.json`'s rules, the hooks, the skills, `AGENTS.md`
  and the README.

## PR 3: The editor and the add-on move into apps/

- `git mv` the editor into `apps/editor/`, as `@anki-hebrew/editor`. That covers `src/`,
  `scripts/`, `evals/`, `vite.config.ts` and `tsconfig.json`. The test setup and fakes go with it
  for now; the fixtures and scenarios stay at the root.
- `git mv addon/ apps/addon/`, then fix what names it:
  - the Justfile's working directory, and CI's paths and uv cache glob;
  - `format-file.sh`'s ruff path and `anki-guard.sh`'s comment;
  - `.claude/rules/python.md`'s glob;
  - the conftest's path to the fixtures.
- At the root: `tsconfig.base.json`, Biome's ignores for `**/build` and `**/.svelte-kit`, and
  scripts that fan out with `pnpm -r`. Root `start` runs the editor's build with `node` alone,
  so `npm start` keeps working.
- `build/` becomes `apps/editor/build/`, and the self-update and launch agent follow it.
- Moves and path fixes only, with no change in behaviour.

## PR 4: packages/hebrew

- The first package, so this PR proves the pattern: a source-only package read by Vite, vitest,
  `svelte-check`, and Node's type stripping in `npm run build-index`.
- `#lib/hebrew/*` becomes `@anki-hebrew/hebrew/*`. It has a pure tsconfig.
- `AGENTS.md`'s Hebrew text rule names `packages/hebrew/`.

## PR 5: packages/anki

- `note-type.ts`, `anki/` and the AnkiConnect client, with `fake-anki.ts` as `./testing`.
  `connection.ts` stays in the editor and passes `SANDBOX_URL` in.
- The allowlist's home moves. `AGENTS.md`'s hard rule, `anki-guard.sh`'s comment and the
  sandbox's `server.py` comment name the package's client.

## PR 6: packages/dictionary

- `server/dictionary/`, the types from `api/dictionary.ts`, and the fixture index as `./testing`.
- `build-index` becomes the package's script, still run from the root.
- `needsIndexRebuild` watches the package's paths.

## PR 7: packages/claude

- `server/ai/client.ts`, without the editor's env. `askForStructured` takes the messages client
  and its request settings from the caller. The editor reads `$app/env/private` in a module only
  its routes import, and keeps its settings.
- `fake-claude.ts` becomes `./testing`. `evals/claude/env-hook.ts` goes, if nothing else needs it.
- The editor's prompts stay in `apps/editor/src/lib/server/ai/`.
- `AGENTS.md`'s rule that Claude is reached only from `src/lib/server/ai/` names the package and
  the editor's server.

## PR 8: packages/card

- `card/`, the request and answer types from `api/ai.ts` that it uses, and the attachment types
  from `media/attach.ts`. It has a pure tsconfig.
- `AGENTS.md`'s "Where code goes" becomes one line per package, then the editor's own
  directories.

## Verification

- `pnpm lint && pnpm check && pnpm test` and `just lint && just check && just test` for each PR.
  Until PR 2, those are `npm run`.
- PR 1: a clone one commit behind runs `npm run self-update`, hands over, rebuilds and restarts.
  Then my partner's laptop does the same on its next scheduled run.
- PRs 2 and 3: on my partner's laptop, the next scheduled update installs with pnpm, rebuilds and
  restarts, and the editor opens.
- PR 3: `pnpm sandbox` runs the editor against the sandbox, and `pnpm build` then `npm start`
  serves the build. `git log --follow` on a moved file still shows its history.
- PR 4: `pnpm build-index` runs under Node while importing `@anki-hebrew/hebrew`.

## Relation to other plans

- `dev-sandbox.md`: its PR 1 lands first.
- `anki-addon.md` starts after this plan.
  - Its PRs 1–4 move the editor's Anki reads, the dictionary lookup and the prompts from the
    editor's server into its browser code. The packages they use are already shared by both
    sides.
  - PR 3's query by key splits `packages/dictionary` into the lookup, which the browser runs, and
    the SQL, which stays in Node.
  - PR 7 zips `apps/editor`'s static build into `apps/addon`.
  - PR 8 deletes the self-update and launch agent this plan changes.
- `listening-feed.md` builds `apps/listening/` on `hebrew`, `anki`, `dictionary` and `claude`. Its
  old PR 1 is this plan's PR 7.
- `screenshot-tests.md`: its Playwright config and specs go under `apps/editor/`.

## Open

- **Open:** whether vitest runs once from the root over every package, through `test.projects`,
  or once per package through `pnpm -r`. One run is faster; one per package matches `check`.
  Decide in PR 4.
- **Open:** how a package's tests reach the root's fixtures: a relative path or a shared helper.
  Decide in PR 5, the first package with fixtures.
- **Open:** whether the add-on's Python tooling moves to a root `pyproject.toml` holding a uv
  workspace, as in foodservice-insights. That pays off only with a second Python project, and
  `listening-feed.md`'s `vocalize.py` is a single-file script.
