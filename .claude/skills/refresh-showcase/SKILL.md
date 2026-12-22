---
name: refresh-showcase
description: Recapture the screenshots in `apps/docs/src/assets/showcase/` that the site's home page and the README show, from the sandbox
---

The images in `apps/docs/src/assets/showcase/` go stale silently when the editor or the card
templates change. They are illustrative, so refresh them when they would mislead, not on every
change.

1. Run `pnpm showcase`. It needs what `pnpm test:screenshots` needs, Docker and `oxipng`, and
   rewrites every image from the sandbox, with Claude's recorded replies, so it costs nothing and
   asks nothing of the human. `apps/editor/e2e/showcase.ts` says how each image is reached.
2. Look at each image it rewrote.
3. Reread each image's alt text in the site's home page, `apps/docs/src/content/docs/he/index.md`, and
   in the README against what it now shows, and the prose around it.

A new image comes from a state the sandbox reaches. If it needs a Claude reply that
`tests/fixtures/claude/` lacks, recording one costs a call: ask first.
