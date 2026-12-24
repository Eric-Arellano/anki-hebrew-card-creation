// Asks through the SDK and our own pass-through, with only Anthropic faked, so a change to what the
// app sends that the pass-through would refuse fails here.
import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { AiError, ClaudeOffError } from '@anki-hebrew/claude/client.ts';
import { localIndex } from '@anki-hebrew/dictionary/local-index.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import contract from '@anki-hebrew/tests/contract/claude-pass-through.json' with { type: 'json' };
import checkKelevPlanted from '@anki-hebrew/tests/fixtures/claude/check-kelev-planted.json' with {
  type: 'json',
};
import meaningsLishmor from '@anki-hebrew/tests/fixtures/claude/meanings-lishmor.json' with {
  type: 'json',
};
import spendLimitReached from '@anki-hebrew/tests/fixtures/claude/spend-limit-reached.json' with {
  type: 'json',
};
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { RouteError } from '#lib/api/http.ts';
import { forwardToAnthropic } from '#lib/server/claude-pass-through.ts';
import { afterFailure, askForMeanings, askForNoteCheck, askForSuggestions } from './ask.ts';

const PAGE_ORIGIN = 'http://127.0.0.1:5173';

let index: Awaited<ReturnType<typeof buildFixtureIndex>>;

beforeAll(async () => {
  index = await buildFixtureIndex();
});

afterAll(() => index.remove());

const sefer: SuggestRequest = {
  word: 'ספר',
  pointed: 'סֵפֶר',
  partOfSpeech: 'noun',
  meanings: [{ english: 'book' }],
  forms: [{ label: 'plural', form: 'סְפָרִים' }],
};

// With the Notes that `check-kelev-planted.json`'s request planted, which Claude faulted.
const kelevWithPlantedNotes = {
  partOfSpeech: 'noun',
  fields: { ...fromAnkiFields(realNote('כלב')), notes: 'כלב is feminine in spoken Hebrew.' },
} as const;

/** Our server, with `reply` as what Anthropic answers, and the prompts and headers it is sent. */
function stubServerAndAnthropic(reply: unknown, status = 200) {
  const promptsSent: string[] = [];
  const headersSent: Record<string, string>[] = [];
  vi.stubGlobal('location', { origin: PAGE_ORIGIN });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url === '/api/dictionary/entries') {
      return Response.json(await localIndex(index)(JSON.parse(String(init.body))));
    }
    if (url === `${PAGE_ORIGIN}/api/claude/v1/messages`) {
      return forwardToAnthropic(new Request(url, init), {
        apiKey: contract.apiKey,
        baseURL: undefined,
      });
    }
    if (url === 'https://api.anthropic.com/v1/messages') {
      promptsSent.push(JSON.parse(String(init.body)).messages[0].content);
      headersSent.push(Object.fromEntries(new Headers(init.headers)));
      return Response.json(reply, { status });
    }
    throw new Error(`the page asked for ${url}`);
  });
  return { promptsSent, headersSent };
}

describe('askForSuggestions', () => {
  test('sends Anthropic only the headers the pass-through’s contract expects', async () => {
    const { headersSent } = stubServerAndAnthropic(suggestSefer);
    await askForSuggestions(sefer);
    expect(headersSent).toEqual([contract.expectedForwarded.headers]);
  });

  test('answers with Claude’s suggestions, asking with the homographs', async () => {
    const { promptsSent } = stubServerAndAnthropic(suggestSefer);
    expect(await askForSuggestions(sefer)).toEqual({
      examples: [
        { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
        { hebrew: 'ספר בישול', english: 'cookbook' },
        { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
      ],
      readingContext: 'קראתי ספר',
    });
    expect(promptsSent).toEqual([
      expect.stringContaining(
        'Forms:\n- plural: סְפָרִים\nWithout niqqud, its spelling could also be:\n' +
          '- סַפָּר (noun): barber',
      ),
    ]);
  });

  describe('when the dictionary can’t be asked', () => {
    test('fails with why, without asking Claude', async () => {
      const claudeFetch = vi.fn();
      vi.stubGlobal('location', { origin: PAGE_ORIGIN });
      vi.stubGlobal('fetch', async (url: string) =>
        url === '/api/dictionary/entries'
          ? Response.json({ message: 'No index.', details: 'Run it.' }, { status: 503 })
          : claudeFetch(url),
      );
      await expect(askForSuggestions(sefer)).rejects.toThrow(
        new RouteError({ message: 'No index.', details: 'Run it.' }, 503),
      );
      expect(claudeFetch).not.toHaveBeenCalled();
    });
  });

  describe('when the account reached its spend limit', () => {
    test('fails as a spend limit', async () => {
      stubServerAndAnthropic(spendLimitReached, 400);
      await expect(askForSuggestions(sefer)).rejects.toEqual(
        new ClaudeOffError({ kind: 'spendLimit', limit: 'own' }),
      );
    });
  });
});

describe('askForMeanings', () => {
  test('answers with Claude’s meanings', async () => {
    const { promptsSent } = stubServerAndAnthropic(meaningsLishmor);
    const { meanings } = await askForMeanings({
      partOfSpeech: 'verb',
      word: 'לשמור',
      pointed: 'לִשְׁמֹר',
      meanings: [{ english: 'to keep, guard' }],
      dictionaryDefinitions: [],
      dictionaryPrepositions: [],
    });
    expect(meanings.map(({ english, preposition }) => [english, preposition])).toEqual([
      ['to keep, guard', 'את'],
      ['to look after, protect, guard', 'על'],
      ['to save, keep (for someone)', 'ל'],
    ]);
    expect(promptsSent).toHaveLength(1);
  });
});

describe('askForNoteCheck', () => {
  test('answers with findings, sending none of the note’s media', async () => {
    const { promptsSent } = stubServerAndAnthropic(checkKelevPlanted);
    const { findings } = await askForNoteCheck(kelevWithPlantedNotes);
    expect(findings.map(({ field }) => field)).toEqual(['notes']);
    expect(promptsSent).toEqual([expect.stringContaining('Variant 1 prompt: female dog\n')]);
    expect(promptsSent[0]).not.toMatch(/\.jpg|\.mp3|sound:|<img/);
  });

  describe('when abandoned during the lookup', () => {
    test('never asks Claude', async () => {
      const { promptsSent } = stubServerAndAnthropic(checkKelevPlanted);
      const controller = new AbortController();
      const check = askForNoteCheck(kelevWithPlantedNotes, controller.signal);
      controller.abort();
      await expect(check).rejects.toBeInstanceOf(AiError);
      expect(promptsSent).toEqual([]);
    });
  });
});

describe('afterFailure', () => {
  test('gives the message, with access unchanged', () => {
    expect(afterFailure(new AiError('Claude declined to answer.'))).toEqual({
      failed: { kind: 'failed', message: 'Claude declined to answer.', details: undefined },
      access: undefined,
    });
  });

  test('gives the details a route refused with', () => {
    const refusal = new RouteError({ message: 'No index.', details: 'Run it.' }, 503);
    expect(afterFailure(refusal).failed).toEqual({
      kind: 'failed',
      message: 'No index.',
      details: 'Run it.',
    });
  });

  test('turns access off once a spend limit is reached', () => {
    expect(afterFailure(new ClaudeOffError({ kind: 'spendLimit', limit: 'tier' })).access).toEqual({
      kind: 'spendLimit',
      limit: 'tier',
    });
  });
});
