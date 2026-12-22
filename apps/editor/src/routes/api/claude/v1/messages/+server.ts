import { CLAUDE_TARGET } from '#lib/server/ai/claude.ts';
import { forwardToAnthropic } from '#lib/server/claude-pass-through.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = ({ request }) => forwardToAnthropic(request, CLAUDE_TARGET);
