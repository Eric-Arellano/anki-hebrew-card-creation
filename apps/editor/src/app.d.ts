// See https://svelte.dev/docs/kit/types#app.d.ts
// `declare global` works only in a module, which an export makes this file.
export {};

declare global {
  namespace App {
    // What a route's `error()` answers with. `RouteError` reads it in the browser.
    interface Error {
      message: string;
      // For whoever set up the app, when only they can fix what `message` says.
      details?: string;
    }
  }
}
