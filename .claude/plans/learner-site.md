# The learner site

## Context

`learner-onboarding.md` gives a learner web pages for the steps where they aren't in the editor:
the pitch and Get started before installing, then Studying, a better voice and Claude. Those pages
live on a site, because GitHub shows a classmate a code browser first, and on a phone one long
page with no way between pages.

The site exists: `apps/docs/`, built with Starlight and published to GitHub Pages by
`.github/workflows/pages.yml`, with `ABOUT.md` moved to its home page. What's left is checking its
links, and moving the README's sections for learners onto it. `learner-onboarding.md` writes the
new pages.

### What was established

- **GitHub doesn't redirect a project site when its repo is renamed.** Issues and clones follow
  the new name; `<owner>.github.io/<repo>/` doesn't. GitHub's advice is a custom domain
  ([docs](https://docs.github.com/en/repositories/creating-and-managing-repositories/renaming-a-repository)).
- **Under the site's base path, Starlight resolves its sidebar's links but not links written in a
  page** ([discussion](https://github.com/withastro/starlight/discussions/1763)).
- **`pnpm docs` is a pnpm command of its own**, which shadows a script of that name, so the
  preview is `pnpm site`.

## Decisions

- **Starlight.** Its "On this page" list, sidebar, search and Steps and Tabs components come with
  no code of ours.
  - *Rejected: Docusaurus, because its tree is the heaviest, and its built-in search is Algolia's,
    a third-party service.*
  - *Rejected: VitePress, because Steps and Tabs would be Vue components of ours, and its 2.0 has
    been in alpha for a long time.*
  - *Rejected: a SvelteKit site of our own, because a phone's menu, a table of contents that
    follows the scroll, and search are what a docs framework already gets right. Code of ours
    there is cheap to write but not to keep.*
- **The site is for learners; the README is for developers.** The README keeps what someone runs
  from a clone: the editor, the sandbox, the tests, the launch agent and the evals.
- **Pages are Markdown.** A page is `.md`, and becomes `.mdx` only to use a Starlight component,
  such as Steps or Tabs. Pictures taken by hand go in `src/assets/`, in a folder named for their
  page, apart from the `showcase/` that `pnpm showcase` writes.
- **URLs are flat and named for the learner's task**, such as `/studying/`, `/voice/`,
  `/claude/` and `/get-started/`. A short link pastes well into a class chat, and the sidebar's
  groups give structure without nested paths.
- **The Hebrew pages sit at the root for now, and any URL may change until the freeze**,
  `learner-onboarding.md`'s "Freeze the site's URLs". Adding `/he/` later means moving
  `src/content/docs/` into `he/`, plus Astro `redirects` for any link already shared. If Spanish
  comes, whether it gets `/es/` here or a site of its own is `spanish-addon.md`'s call.
  *Rejected: Starlight's i18n for the Spanish deck, because it serves translations of one set of
  pages, and the Spanish deck would have pages of its own.*
- **Links inside a page are relative**, like `../studying/`, so they hold under the base path and
  after any move to a custom domain. A check of our own reads the built HTML and fails on an
  internal link or `#anchor` that leads nowhere. *Rejected: `starlight-links-validator`, because a
  check over built HTML is a few dozen lines of ours, and it covers the listening pages too.*
- **Code links to the site from one module per app**, such as `apps/editor/src/lib/site.ts`, so
  a URL change is one file. `learner-onboarding.md`'s first link from the editor creates it.
- **A move is only a move.** `git mv` carries each file, and only its paths, links and title
  change, so review and `git log --follow` see a move. Bringing the moved wording in line with
  `AGENTS.md` § What the editor says is `learner-onboarding.md`'s work.

## PR 1: Check the site's links

- `apps/docs/scripts/`: a pure function that takes each built page's path and HTML and returns
  every internal link, picture and `#anchor` that leads nowhere. It is tested beside it, on a
  link to a missing page, a missing anchor, a link under the base path, and an outside link that
  is skipped. A small CLI walks a folder and runs it.
- The docs package's `test` builds the site, then runs the check on `_site/`.
- `pages.yml` runs the check on the assembled `_site/` before uploading, so the listening pages
  are checked too once they join.

## PR 2: The README's sections for learners, on the site

- Moved as they are, each as a page with the sidebar listing it:
  - "Sharing your deck" becomes `/sharing/`;
  - "What it reads on your machine" and "What it sends over the network" become `/privacy/`.
- The README links to each. "Setting up another learner's Anki" stays in the README, since it
  needs a terminal until the add-on.

## Verification

- `pnpm lint && pnpm check && pnpm test` for each PR.
- `pnpm site` at a desktop's width and a phone's, in light and dark.
- PR 1: a broken link and a broken anchor, planted and then removed, each fail `pnpm test`.

## Steps for me

- Before the site's first PR merges, set Settings › Pages › Source to GitHub Actions.
- After it deploys, set the repo's Website, in its About box, to the site's URL.
