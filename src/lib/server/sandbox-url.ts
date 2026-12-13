// The sandbox Anki (`npm run sandbox`) is reached at `SANDBOX_URL`, and card contents go wherever it
// points, so it may only point at this machine, like the real AnkiConnect's address.
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** `SANDBOX_URL` as the server uses it, `undefined` when it is blank, or a throw off loopback. */
export function parseSandboxUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const url = URL.parse(value);
  if (url === null) throw new Error(`SANDBOX_URL isn't a URL: ${value}`);
  if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname)) {
    throw new Error(`SANDBOX_URL must be http:// on 127.0.0.1, localhost or [::1], not ${value}`);
  }
  // The sandbox answers AnkiConnect at its root, so a path would send every request astray.
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error(`SANDBOX_URL must be only a scheme, host and port, not ${value}`);
  }
  return url.origin;
}
