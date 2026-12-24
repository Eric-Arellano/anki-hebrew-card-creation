// The contract between the page and its backend: every request the page makes under `/api/`, except
// `/api/draft`, which it makes only inside Anki. The add-on will answer the same requests, so nothing
// here depends on how the page is served.
import { createAnkiClient } from '@anki-hebrew/anki/client.ts';
import { claudeAccess } from '@anki-hebrew/claude/client.ts';
import { dictionaryPaths } from '@anki-hebrew/dictionary/paths.ts';
import { isHttpError } from '@sveltejs/kit';
import { addNote } from './anki/add-note.ts';
import { forwardReadToAnki } from './anki/read.ts';
import { saveNote } from './anki/save-note.ts';
import { storeMedia } from './anki/store-media.ts';
import { forwardToAnthropic } from './claude-pass-through.ts';
import { queryEntries } from './dictionary-entries.ts';
import { listForvoDownloads, sendForvoDownload } from './forvo-routes.ts';
import { whyRequestIsRefused } from './request-guard.ts';
import type { Settings } from './settings.ts';

const NOTE_PATH = /^\/api\/anki\/notes\/([^/]+)$/;

/** Answers `request`, as `settings` has it, or refuses one that another site may have sent. */
export async function answerApi(settings: Settings, request: Request): Promise<Response> {
  const refusalReason = whyRequestIsRefused(request);
  if (refusalReason !== undefined) return new Response(refusalReason, { status: 403 });
  try {
    return await route(settings, request);
  } catch (cause) {
    if (isHttpError(cause)) return Response.json(cause.body, { status: cause.status });
    console.error(cause);
    return Response.json({ message: 'Internal Error' }, { status: 500 });
  }
}

async function route(settings: Settings, request: Request): Promise<Response> {
  const { claude, forvoDirectory } = settings;
  const anki = createAnkiClient(settings.ankiUrl);
  const dictionary = dictionaryPaths(settings.dictionaryDirectory);
  const url = new URL(request.url);

  switch (`${request.method} ${url.pathname}`) {
    case 'POST /api/anki/read':
      return forwardReadToAnki(anki, request);
    case 'POST /api/anki/notes':
      return addNote(anki, request);
    case 'POST /api/anki/media':
      return storeMedia(anki, request);
    case 'POST /api/dictionary/entries':
      return queryEntries(dictionary, request);
    case 'GET /api/forvo/downloads':
      return listForvoDownloads(forvoDirectory, dictionary, url);
    case 'GET /api/forvo/downloads/file':
      return sendForvoDownload(forvoDirectory, url);
    case 'GET /api/claude/access':
      return Response.json(claudeAccess(claude.apiKey));
    case 'POST /api/claude/v1/messages':
      return forwardToAnthropic(request, claude);
  }
  const noteId = NOTE_PATH.exec(url.pathname)?.[1];
  if (request.method === 'POST' && noteId !== undefined) return saveNote(anki, noteId, request);
  return Response.json({ message: 'Not found' }, { status: 404 });
}
