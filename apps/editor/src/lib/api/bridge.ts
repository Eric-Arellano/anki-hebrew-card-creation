// The page's requests when it runs in the add-on's window. Python answers them over Anki's bridge, in
// `apps/addon/src/hebrew_editor/bridge.py`, so nothing listens on a port.

import { fromBase64 } from './base64.ts';

export type BridgeRequest = Pick<RequestInit, 'method' | 'headers'> & { body?: string };

// A file's bytes come as base64, and anything else as JSON.
export type BridgeReply = { status: number; headers: Record<string, string> } & (
  | { body: unknown }
  | { base64: string }
);

// Anki's bridge: `pycmd` hands Python a string. Python then calls `receiveAnkiReply`, at once or
// when a slower answer is ready.
export type AnkiGlobals = {
  qt?: unknown;
  pycmd?: (message: string) => void;
  receiveAnkiReply?: (id: string, reply: BridgeReply) => void;
};

const ankiGlobals = globalThis as AnkiGlobals;

const awaitingReply = new Map<string, (reply: BridgeReply) => void>();

ankiGlobals.receiveAnkiReply = (id, reply) => {
  awaitingReply.get(id)?.(reply);
  awaitingReply.delete(id);
};

const PYCMD_POLL_MS = 10;

/** Whether an Anki window holds the page. Qt sets `qt` before any of the page's scripts run. */
export function isInsideAnki(): boolean {
  return ankiGlobals.qt !== undefined;
}

/** What `fetch(path, request)` would answer, asked of the add-on. */
export async function askAnki(path: string, request?: BridgeRequest): Promise<Response> {
  const pycmd = await loadedPycmd();
  // Unique across loads of the page, so an answer to the last load can't pass for one to this.
  const id = crypto.randomUUID();
  const message = JSON.stringify({
    id,
    method: request?.method ?? 'GET',
    path,
    // Python reads them by lowercase name, as this lists them.
    headers: Object.fromEntries(new Headers(request?.headers)),
    body: request?.body ?? '',
  });
  const reply = await new Promise<BridgeReply>((resolve) => {
    awaitingReply.set(id, resolve);
    pycmd(message);
  });
  const { status, headers } = reply;
  if ('base64' in reply) return new Response(fromBase64(reply.base64), { status, headers });
  return Response.json(reply.body, { status, headers });
}

// Anki defines `pycmd` a moment after the page loads, with no event to wait for, and the page's
// first request comes sooner.
async function loadedPycmd(): Promise<NonNullable<AnkiGlobals['pycmd']>> {
  while (ankiGlobals.pycmd === undefined) {
    await new Promise((resolve) => setTimeout(resolve, PYCMD_POLL_MS));
  }
  return ankiGlobals.pycmd;
}
