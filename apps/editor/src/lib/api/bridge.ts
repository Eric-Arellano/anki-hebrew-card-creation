// The page's requests when it runs in the add-on's window. Python answers them over Anki's bridge, in
// `apps/addon/src/hebrew_editor/bridge.py`, so nothing listens on a port.

export type BridgeRequest = { method: 'POST'; headers: Record<string, string>; body: string };

type BridgeReply = { status: number; body: unknown };

// Anki's bridge: `pycmd` hands Python a string, and `onReply` what Python returned.
type AnkiGlobals = {
  qt?: unknown;
  pycmd?: (message: string, onReply: (reply: BridgeReply) => void) => void;
};

const ankiGlobals = globalThis as AnkiGlobals;

const PYCMD_POLL_MS = 10;

/** Whether an Anki window holds the page. Qt sets `qt` before any of the page's scripts run. */
export function isInsideAnki(): boolean {
  return ankiGlobals.qt !== undefined;
}

/** What `fetch(path, request)` would answer, asked of the add-on. */
export async function askAnki(path: string, request?: BridgeRequest): Promise<Response> {
  const pycmd = await loadedPycmd();
  const message = JSON.stringify({
    method: request?.method ?? 'GET',
    path,
    body: request?.body ?? '',
  });
  const { status, body } = await new Promise<BridgeReply>((resolve) => pycmd(message, resolve));
  return Response.json(body, { status });
}

// Anki defines `pycmd` a moment after the page loads, with no event to wait for, and the page's
// first request comes sooner.
async function loadedPycmd(): Promise<NonNullable<AnkiGlobals['pycmd']>> {
  while (ankiGlobals.pycmd === undefined) {
    await new Promise((resolve) => setTimeout(resolve, PYCMD_POLL_MS));
  }
  return ankiGlobals.pycmd;
}
