import { createAnkiClient } from '@anki-hebrew/anki/client.ts';
import { SANDBOX_URL } from '$app/env/private';

// Card contents go wherever this points, so it may only point at this machine. `SANDBOX_URL` is
// held to loopback by `src/env.ts`.
export const anki = createAnkiClient(SANDBOX_URL ?? 'http://127.0.0.1:8765');
