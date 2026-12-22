---
paths:
  - "apps/docs/**"
---

# The learner site

`apps/docs/` is the learner site, published to GitHub Pages: what the app is and how to use it,
for the classmate in `AGENTS.md` § What the editor says, whose rules every page follows.
Developers read the README instead.

- Its pages are Markdown in `src/content/docs/`, in a folder per language. A page becomes
  `.mdx` only to use a Starlight component, such as Steps.
- The pictures `pnpm showcase` writes are in `src/assets/showcase/`; the `/refresh-showcase`
  skill says when and how to retake them. A picture of Anki's own windows, which
  `just anki-screens` writes, and a picture taken by hand go in `src/assets/`, in a folder named
  for its page.
- A published URL never goes away. `scripts/published-paths.ts` lists them, and `pnpm test` fails
  when one leads nowhere or a new page isn't listed.
- `pnpm test` fails on a link within the site that leads nowhere. After you add a link to another
  site, run `pnpm site:check-external-links` too.
