import { getAnkiStatus } from '#lib/anki/status.ts';
import { anki } from '#lib/server/anki/connection.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => Response.json(await getAnkiStatus(anki));
