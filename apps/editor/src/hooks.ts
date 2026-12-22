import type { Reroute } from '@sveltejs/kit/hooks';

/** Anki serves the page only at `/index.html`, which the router would call a missing page. */
export const reroute: Reroute = ({ url }) =>
  url.pathname.endsWith('/index.html') ? url.pathname.slice(0, -'index.html'.length) : undefined;
