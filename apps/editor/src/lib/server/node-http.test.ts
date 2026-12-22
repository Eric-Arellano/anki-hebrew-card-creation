import { once } from 'node:events';
import { createServer, type Server, request as sendRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, test } from 'vitest';
import { MAX_BODY_BYTES, respondWith } from './node-http.ts';

let server: Server | undefined;

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
});

// Through a real socket, since the limit and the abort come from Node's own streams.
async function serve(answer: (request: Request) => Promise<Response>): Promise<number> {
  server = createServer((incoming, outgoing) => respondWith(answer, incoming, outgoing));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return (server.address() as AddressInfo).port;
}

async function post(port: number, body: string) {
  const request = sendRequest({ host: '127.0.0.1', port, method: 'POST', path: '/api/x?y=1' });
  // The server stops reading a body over the limit, so the rest of it may have nowhere to go.
  request.on('error', () => {});
  request.end(body);
  const [response] = await once(request, 'response');
  response.setEncoding('utf8');
  let text = '';
  for await (const chunk of response) text += chunk;
  return { status: response.statusCode, text };
}

async function describeRequest(request: Request): Promise<Response> {
  const { pathname, search } = new URL(request.url);
  const length = await request.text().then(
    (body) => body.length,
    () => 'too long',
  );
  return new Response(`${request.method} ${pathname}${search} ${length}`, { status: 201 });
}

describe('respondWith', () => {
  test('carries the request and the answer, for a body up to the limit', async () => {
    const port = await serve(describeRequest);
    expect(await post(port, 'a'.repeat(MAX_BODY_BYTES))).toEqual({
      status: 201,
      text: `POST /api/x?y=1 ${MAX_BODY_BYTES}`,
    });
  });

  test('fails reading a body over the limit, and still answers', async () => {
    const port = await serve(describeRequest);
    expect(await post(port, 'a'.repeat(MAX_BODY_BYTES + 1))).toEqual({
      status: 201,
      text: 'POST /api/x?y=1 too long',
    });
  });

  test('aborts the request once the page gives up on the answer', async () => {
    const received = Promise.withResolvers<Request>();
    const port = await serve(async (request) => {
      received.resolve(request);
      await once(request.signal, 'abort');
      return new Response();
    });
    const request = sendRequest({ host: '127.0.0.1', port });
    request.on('error', () => {});
    request.end();
    const { signal } = await received.promise;
    expect(signal.aborted).toBe(false);
    request.destroy();
    if (!signal.aborted) await once(signal, 'abort');
    expect(signal.aborted).toBe(true);
  });
});
