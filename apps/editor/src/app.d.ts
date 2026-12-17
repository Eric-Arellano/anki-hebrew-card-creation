// See https://svelte.dev/docs/kit/types#app.d.ts
import type { SpendLimit } from '@anki-hebrew/claude/client.ts';

declare global {
  namespace App {
    // What a route's `error()` answers with. `RouteError` reads it in the browser.
    interface Error {
      message: string;
      // For whoever set up the app, when only they can fix what `message` says.
      details?: string;
      // Which spend limit Claude reached, on a Claude route's 402.
      spendLimit?: SpendLimit;
    }
  }
}
