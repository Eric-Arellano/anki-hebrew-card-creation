// Asks through the SDK and our own pass-through, with only Anthropic faked, so a change to what the
// app sends that the pass-through would refuse fails here.
import { fromAnkiFields } from '@anki-hebrew/anki/note-type.ts';
import { realNote } from '@anki-hebrew/anki/testing/real-notes.ts';
import type { SuggestRequest } from '@anki-hebrew/card/ai/requests.ts';
import { AiError, SpendLimitError } from '@anki-hebrew/claude/client.ts';
import { localIndex } from '@anki-hebrew/dictionary/local-index.ts';
import { buildFixtureIndex } from '@anki-hebrew/dictionary/testing/dictionary-index.ts';
import checkKelevPlanted from '@anki-hebrew/tests/fixtures/claude/check-kelev-planted.json' with {
  type: 'json',
};
import invalidApiKey from '@anki-hebrew/tests/fixtures/claude/invalid-api-key.json' with {
  type: 'json',
};
import spendLimitReached from '@anki-hebrew/tests/fixtures/claude/spend-limit-reached.json' with {
  type: 'json',
};
import suggestSefer from '@anki-hebrew/tests/fixtures/claude/suggest-sefer.json' with {
  type: 'json',
};
import verbMeaningsLishmor from '@anki-hebrew/tests/fixtures/claude/verb-meanings-lishmor.json' with {
  type: 'json',
};
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { RouteError } from '#lib/api/http.ts';
import { passThrough } from '#lib/server/claude-pass-through.ts';
import {
  accessAfterFailure,
  askForNoteCheck,
  askForSuggestions,
  askForVerbMeanings,
} from './ask.ts';

const PAGE = 'http://127.0.0.1:5173';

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
const kelev = {
  partOfSpeech: 'noun',
  fields: { ...fromAnkiFields(realNote('כלב')), notes: 'כלב is feminine in spoken Hebrew.' },
} as const;

/** Our server, with `reply` as what Anthropic answers, and the messages Anthropic is sent. */
function stubAnthropic(reply: unknown, status = 200) {
  const messages: string[] = [];
  vi.stubGlobal('location', { origin: PAGE });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url === '/api/dictionary/entries') {
      return Response.json(await localIndex(index)(JSON.parse(String(init.body))));
    }
    if (url === `${PAGE}/api/claude/v1/messages`) {
      return passThrough(new Request(url, init), { apiKey: 'sk-ant-key', baseURL: undefined });
    }
    if (url === 'https://api.anthropic.com/v1/messages') {
      messages.push(JSON.parse(String(init.body)).messages[0].content);
      return Response.json(reply, { status });
    }
    throw new Error(`the page asked for ${url}`);
  });
  return messages;
}

describe('askForSuggestions', () => {
  test('answers with Claude’s suggestions, asking with the homographs', async () => {
    const messages = stubAnthropic(suggestSefer);
    expect(await askForSuggestions(sefer)).toEqual({
      examples: [
        { hebrew: 'אני קורא ספר מעניין', english: "I'm reading an interesting book" },
        { hebrew: 'ספר בישול', english: 'cookbook' },
        { hebrew: 'הספרים על המדף', english: 'the books are on the shelf' },
      ],
      readingContext: 'קראתי ספר',
    });
    expect(messages).toEqual([
      expect.stringContaining(
        'Forms:\n- plural: סְפָרִים\nWithout niqqud, its spelling could also be:\n' +
          '- סַפָּר (noun): barber',
      ),
    ]);
  });

  describe('when the dictionary can’t be asked', () => {
    test('fails with why, without asking Claude', async () => {
      const claude = vi.fn();
      vi.stubGlobal('location', { origin: PAGE });
      vi.stubGlobal('fetch', async (url: string) =>
        url === '/api/dictionary/entries'
          ? Response.json({ message: 'No index.', details: 'Run it.' }, { status: 503 })
          : claude(url),
      );
      await expect(askForSuggestions(sefer)).rejects.toThrow(
        new RouteError({ message: 'No index.', details: 'Run it.' }, 503),
      );
      expect(claude).not.toHaveBeenCalled();
    });
  });

  describe('when the account reached its spend limit', () => {
    test('fails as a spend limit', async () => {
      stubAnthropic(spendLimitReached, 400);
      await expect(askForSuggestions(sefer)).rejects.toEqual(new SpendLimitError('own'));
    });
  });

  describe('when Anthropic refuses the key', () => {
    test('fails with details for whoever set up the app', async () => {
      stubAnthropic(invalidApiKey, 401);
      await expect(askForSuggestions(sefer)).rejects.toHaveProperty(
        'details',
        expect.stringContaining('invalid x-api-key'),
      );
    });
  });
});

describe('askForVerbMeanings', () => {
  test('answers with Claude’s meanings', async () => {
    const messages = stubAnthropic(verbMeaningsLishmor);
    const { meanings } = await askForVerbMeanings({
      word: 'לשמור',
      pointed: 'לִשְׁמֹר',
      meanings: [{ english: 'to keep, guard' }],
      dictionaryDefinitions: [],
      dictionaryPrepositions: [],
    });
    expect(meanings.map(({ english, preposition }) => [english, preposition])).toEqual([
      ['to keep, guard', 'את'],
      ['to look after, protect', 'על'],
    ]);
    expect(messages).toHaveLength(1);
  });
});

describe('askForNoteCheck', () => {
  test('answers with findings, sending none of the note’s media', async () => {
    const messages = stubAnthropic(checkKelevPlanted);
    const { findings } = await askForNoteCheck(kelev);
    expect(findings.map(({ field }) => field)).toEqual(['notes']);
    expect(messages).toEqual([expect.stringContaining('Variant 1 prompt: female dog\n')]);
    expect(messages[0]).not.toMatch(/\.jpg|\.mp3|sound:|<img/);
  });

  describe('when abandoned during the lookup', () => {
    test('never asks Claude', async () => {
      const messages = stubAnthropic(checkKelevPlanted);
      const controller = new AbortController();
      const check = askForNoteCheck(kelev, controller.signal);
      controller.abort();
      await expect(check).rejects.toBeInstanceOf(AiError);
      expect(messages).toEqual([]);
    });
  });
});

describe('accessAfterFailure', () => {
  test('is off once a spend limit is reached', () => {
    expect(accessAfterFailure(new SpendLimitError('tier'))).toEqual({
      kind: 'spendLimit',
      limit: 'tier',
    });
  });

  test('is unchanged after any other failure', () => {
    expect(accessAfterFailure(new AiError('Claude declined to answer.'))).toBeUndefined();
  });
});
