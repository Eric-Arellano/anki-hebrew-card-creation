import { CLAUDE } from '#lib/server/ai/claude.ts';
import { passThrough } from '#lib/server/claude-pass-through.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ request }) => passThrough(request, CLAUDE);
