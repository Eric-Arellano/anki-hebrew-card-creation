import type { IncomingMessage, ServerResponse } from 'node:http';
import { getRequest, setResponse } from '@sveltejs/kit/node';

/** The most a request may hold, which an attachment's bytes in base64 come nearest to. */
export const MAX_BODY_BYTES = 8 * 1024 * 1024;

/** Has `answer` answer a request Node's server received. */
export async function respondWith(
  answer: (request: Request) => Promise<Response>,
  incoming: IncomingMessage,
  outgoing: ServerResponse,
): Promise<void> {
  let request: Request;
  try {
    request = getRequest({
      request: incoming,
      // Its closing early aborts the request, so Claude stops when the page gives up on an answer.
      response: outgoing,
      base: 'http://127.0.0.1',
      bodySizeLimit: MAX_BODY_BYTES,
    });
  } catch {
    // A method or address that no `Request` can hold, which no browser sends.
    outgoing.writeHead(400).end();
    return;
  }
  setResponse(outgoing, await answer(request));
}
