// @vitest-environment jsdom

import type { VerbMeaningSuggestions } from '@anki-hebrew/card/ai/requests.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import {
  amarEntry,
  chikaEntry,
  choosePartOfSpeech,
  choosePreposition,
  chosenPreposition,
  fillInputs,
  heldReply,
  input,
  renderConnectedEditor,
  type ServerReplies,
  type ServerRequest,
  typeInto,
} from './CardEditor.harness.ts';

// As Claude split “to keep, guard” for לִשְׁמֹר when the reply in `tests/fixtures/claude/` was
// first captured, on 2026-11-26.
const lishmorSplit: VerbMeaningSuggestions = {
  meanings: [
    { english: 'to keep', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
    {
      english: 'to guard, look after',
      preposition: 'על',
      fromRowIndex: 0,
      fromDefinitionIndices: [],
    },
  ],
};

// As `/api/ai/verb-meanings` answers for לִשְׁמֹר and “to keep, guard”, from the reply captured
// in `tests/fixtures/claude/verb-meanings-lishmor.json`.
const lishmorKept: VerbMeaningSuggestions = {
  meanings: [
    {
      english: 'to keep, guard',
      preposition: 'את',
      fromRowIndex: 0,
      fromDefinitionIndices: [],
      note: 'In the sense of guarding or protecting, על is as common.',
    },
    { english: 'to look after, protect', preposition: 'על', fromDefinitionIndices: [] },
  ],
};

// As Claude answered in a trial of the prompt, overriding the preposition chosen.
const laazorOverridden: VerbMeaningSuggestions = {
  meanings: [
    {
      english: 'to help',
      preposition: 'ל',
      fromRowIndex: 0,
      fromDefinitionIndices: [],
      note: 'Changed from את: לעזור takes ל before the person helped (עוזר לו).',
    },
  ],
};

// As the route answers for לוֹמַר with no rows, from `tests/fixtures/claude/verb-meanings-amar.json`.
const lomarMeanings: VerbMeaningSuggestions = {
  meanings: [
    { english: 'to say', preposition: 'את', fromDefinitionIndices: [0] },
    { english: 'to tell (someone)', preposition: 'ל', fromDefinitionIndices: [0] },
  ],
};

function suggestButton() {
  return screen.getByRole('button', { name: 'Suggest meanings with Claude' }) as HTMLButtonElement;
}

function verbMeaningsRequests(requests: ServerRequest[]) {
  return requests.filter((request) => request.path === '/api/ai/verb-meanings');
}

function status() {
  return document.getElementById('claude-meanings-status')?.textContent?.trim();
}

function claudeList() {
  return screen.getByRole('group', { name: /^Claude's meanings of/ });
}

function claudeMeaning(name: string | RegExp): HTMLInputElement {
  return within(claudeList()).getByRole('checkbox', { name }) as HTMLInputElement;
}

const LEFT_OUT = "Wiktionary's meanings Claude left out";

function leftOutList() {
  return screen.getByRole('group', { name: LEFT_OUT });
}

function leftOutDefinition(name: string): HTMLInputElement {
  return within(leftOutList()).getByRole('checkbox', { name }) as HTMLInputElement;
}

async function clickSuggest() {
  await fireEvent.click(suggestButton());
  await waitFor(() => expect(status()).not.toBe('Asking Claude…'));
}

function querySuggestButton() {
  return screen.queryByRole('button', { name: 'Suggest meanings with Claude' });
}

async function typeVerb(word: string, pointed: string, gloss: string) {
  await fillInputs({ word, pointed, gloss });
  await choosePartOfSpeech('Verb');
}

async function pick(entry: DictionaryCandidate, replies: Omit<ServerReplies, 'status'> = {}) {
  const requests = await renderConnectedEditor({
    lookup: { match: 'exact', candidates: [entry], titleHasEntry: true, staleIndex: false },
    ...replies,
  });
  await typeInto(input('Hebrew word, without niqqud'), entry.title);
  const dictionary = screen.getByRole('region', { name: 'Dictionary' });
  await fireEvent.click(
    await within(dictionary).findByRole('button', { name: new RegExp(entry.pointed ?? '') }),
  );
  return requests;
}

// אָמַר has two infinitives, so the word stays blank until the human types one.
async function pickAmar(replies: Omit<ServerReplies, 'status'>) {
  await pick(amarEntry, replies);
  await typeInto(input('Infinitive, without niqqud'), 'לומר');
}

function meaningInputs(): string[] {
  return screen
    .getAllByLabelText(/^English meaning( \d+)?$/, { selector: 'input' })
    .map((element) => (element as HTMLInputElement).value);
}

describe('CardEditor', () => {
  describe('suggesting a verb’s meanings', () => {
    test('asks with the verb, its niqqud, and each meaning with any preposition chosen', async () => {
      const requests = await renderConnectedEditor({
        verbMeanings: () => Response.json(lishmorSplit),
      });
      await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
      await choosePreposition('to help', 'אֶת');
      await clickSuggest();
      expect(verbMeaningsRequests(requests)).toEqual([
        {
          method: 'POST',
          path: '/api/ai/verb-meanings',
          body: {
            word: 'לעזור',
            pointed: 'לַעֲזֹר',
            meanings: [{ english: 'to help', preposition: 'את' }],
            dictionaryDefinitions: [],
            dictionaryPrepositions: [],
          },
        },
      ]);
    });

    test('asks without a preposition the human cleared', async () => {
      const requests = await renderConnectedEditor({
        verbMeanings: () => Response.json(lishmorSplit),
      });
      await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
      await choosePreposition('to help', 'אֶת');
      await choosePreposition('to help', 'Choose…');
      expect(chosenPreposition('to help')).toBeUndefined();
      await clickSuggest();
      expect(verbMeaningsRequests(requests).map(({ body }) => body)).toEqual([
        {
          word: 'לעזור',
          pointed: 'לַעֲזֹר',
          meanings: [{ english: 'to help' }],
          dictionaryDefinitions: [],
          dictionaryPrepositions: [],
        },
      ]);
    });

    test('asks with the picked entry’s definitions and prepositions, and its one definition filled', async () => {
      const requests = await pick(chikaEntry);
      await clickSuggest();
      expect(verbMeaningsRequests(requests).map(({ body }) => body)).toEqual([
        {
          word: 'לחכות',
          pointed: 'לְחַכּוֹת',
          meanings: [{ english: 'to wait, wait for [with לְ־ ‘for’]' }],
          dictionaryDefinitions: ['to wait, wait for [with לְ־ ‘for’]'],
          dictionaryPrepositions: ['ל'],
        },
      ]);
    });

    describe('when Claude splits a line', () => {
      test('names the line each part replaces, and leaves both unchecked', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(lishmorSplit) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        expect(
          within(claudeList())
            .getAllByRole('checkbox')
            .map((checkbox) => [
              checkbox.closest('label')?.textContent?.replace(/\s+/g, ' ').trim(),
              (checkbox as HTMLInputElement).checked,
            ]),
        ).toEqual([
          ['to keep אֶת Instead of your “to keep, guard”', false],
          ['to guard, look after עַל Instead of your “to keep, guard”', false],
        ]);
      });

      test('puts the parts in the line’s place as each is checked, and the line back once none is', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(lishmorSplit) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();

        await fireEvent.click(claudeMeaning(/^to keep/));
        expect(meaningInputs()).toEqual(['to keep']);
        expect(chosenPreposition('to keep')).toBe('אֶת');
        await fireEvent.click(claudeMeaning(/^to guard/));
        expect(meaningInputs()).toEqual(['to keep', 'to guard, look after']);
        expect(chosenPreposition('to guard, look after')).toBe('עַל');

        await fireEvent.click(claudeMeaning(/^to keep/));
        expect(meaningInputs()).toEqual(['to guard, look after']);
        await fireEvent.click(claudeMeaning(/^to guard/));
        expect(meaningInputs()).toEqual(['to keep, guard']);
        expect(chosenPreposition('to keep, guard')).toBeUndefined();
      });
    });

    describe('when Claude overrides a preposition chosen', () => {
      test('says which was chosen and why, and checking swaps it in place', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(laazorOverridden) });
        await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
        await choosePreposition('to help', 'אֶת');
        await clickSuggest();
        expect(claudeMeaning('to help לְ־ You chose אֶת').checked).toBe(false);
        expect(within(claudeList()).getByText(/לעזור takes ל before the person/)).toBeTruthy();

        await fireEvent.click(claudeMeaning(/^to help/));
        expect(meaningInputs()).toEqual(['to help']);
        expect(chosenPreposition('to help')).toBe('לְ־');
        await fireEvent.click(claudeMeaning(/^to help/));
        expect(chosenPreposition('to help')).toBe('אֶת');
      });
    });

    describe('when Claude gives a line a preposition and adds a meaning', () => {
      test('leaves both unchecked, with Claude’s note, and checking fills the rows', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(lishmorKept) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        expect(claudeMeaning('to keep, guard אֶת').checked).toBe(false);
        expect(within(claudeList()).getByText(/על is as common/)).toBeTruthy();

        await fireEvent.click(claudeMeaning(/^to keep, guard/));
        await fireEvent.click(claudeMeaning(/^to look after/));
        expect(meaningInputs()).toEqual(['to keep, guard', 'to look after, protect']);
        expect(chosenPreposition('to keep, guard')).toBe('אֶת');
        expect(chosenPreposition('to look after, protect')).toBe('עַל');
      });
    });

    describe('when Claude keeps a line as it stands', () => {
      test('shows it checked from the start', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(lishmorKept) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await choosePreposition('to keep, guard', 'אֶת');
        await clickSuggest();
        expect(claudeMeaning('to keep, guard אֶת').checked).toBe(true);
      });
    });

    describe('when the human edits a row after Claude answers', () => {
      test('still checks what the rows hold, and adds a row beside the edited one', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(lishmorSplit) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        await typeInto(input('English meaning'), 'to guard');
        expect(screen.queryByText(/since Claude answered/)).toBeNull();

        await fireEvent.click(claudeMeaning(/^to keep/));
        expect(meaningInputs()).toEqual(['to guard', 'to keep']);
        await fireEvent.click(claudeMeaning(/^to keep/));
        expect(meaningInputs()).toEqual(['to guard']);
      });
    });

    describe('when the rows change while Claude answers', () => {
      test('still offers the answer, and checking gives the row its preposition', async () => {
        const { reply: verbMeanings, send } = heldReply<VerbMeaningSuggestions>();
        await renderConnectedEditor({ verbMeanings });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await fireEvent.click(suggestButton());
        await typeInto(input('English meaning'), 'to keep');
        send(lishmorSplit);
        await waitFor(() => expect(claudeMeaning(/^to keep/).checked).toBe(false));

        await fireEvent.click(claudeMeaning(/^to keep/));
        expect(meaningInputs()).toEqual(['to keep']);
        expect(chosenPreposition('to keep')).toBe('אֶת');
      });
    });

    describe('with an entry picked', () => {
      test('lists below Claude’s meanings only the definitions they aren’t drawn from', async () => {
        await pickAmar({ verbMeanings: () => Response.json(lomarMeanings) });
        await clickSuggest();
        expect(screen.queryByRole('group', { name: /^Wiktionary's meanings of/ })).toBeNull();
        const lines = within(leftOutList()).getAllByRole('listitem');
        expect(lines.map((line) => line.textContent?.trim())).toEqual(['to intend', 'to mean']);
      });

      test('checks each line by its own words alone', async () => {
        await pickAmar({ verbMeanings: () => Response.json(lomarMeanings) });
        await clickSuggest();
        await fireEvent.click(claudeMeaning(/^to say/));
        await fireEvent.click(leftOutDefinition('to mean'));
        expect(meaningInputs()).toEqual(['to say', 'to mean']);
        expect(leftOutDefinition('to intend').checked).toBe(false);
        expect(claudeMeaning(/^to tell/).checked).toBe(false);

        await fireEvent.click(claudeMeaning(/^to say/));
        expect(meaningInputs()).toEqual(['to mean']);
        expect(leftOutDefinition('to mean').checked).toBe(true);
      });

      test('drops Claude’s answer on Undo and choose another', async () => {
        await pickAmar({ verbMeanings: () => Response.json(lomarMeanings) });
        await clickSuggest();
        await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
        expect(screen.queryByRole('group', { name: /^Claude's meanings of/ })).toBeNull();
        expect(screen.queryByRole('group', { name: LEFT_OUT })).toBeNull();
      });
    });

    describe('with no entry picked', () => {
      test('shows Claude’s meanings alone', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(lishmorKept) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        expect(claudeMeaning(/^to look after/)).toBeTruthy();
        expect(screen.queryByRole('group', { name: LEFT_OUT })).toBeNull();
      });
    });

    describe('once Claude answers', () => {
      test('takes the button away, even after a row is typed', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(lishmorKept) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        expect(querySuggestButton()).toBeNull();
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'to watch over');
        expect(querySuggestButton()).toBeNull();
      });
    });

    describe('when the human types another word', () => {
      test('drops Claude’s answer, and offers the button again', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json(lishmorSplit) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        await typeInto(input('Infinitive, without niqqud'), 'לשמר');
        expect(screen.queryByRole('group', { name: /^Claude's meanings of/ })).toBeNull();
        expect(querySuggestButton()).not.toBeNull();
      });
    });

    describe('when Claude has no meanings', () => {
      test('says so', async () => {
        await renderConnectedEditor({ verbMeanings: () => Response.json({ meanings: [] }) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        expect(status()).toBe('Claude had no meanings to suggest.');
      });
    });

    describe('when the call fails', () => {
      test('says why', async () => {
        await renderConnectedEditor({
          verbMeanings: () =>
            Response.json({ message: 'Claude declined to answer.' }, { status: 502 }),
        });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        expect(status()).toBe("Claude couldn't suggest meanings. Claude declined to answer.");
        expect(suggestButton().disabled).toBe(false);
      });
    });

    describe('before Claude is asked', () => {
      test('says nothing beside the button', async () => {
        await renderConnectedEditor();
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        expect(status()).toBe('');
      });
    });

    describe('before there is a verb', () => {
      test('is disabled, saying why', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Verb');
        expect(suggestButton().disabled).toBe(true);
        expect(status()).toBe('Type the verb first.');
      });
    });

    describe('before there is an entry or a meaning', () => {
      test('is disabled, saying why', async () => {
        await renderConnectedEditor();
        await typeInto(input('Hebrew word, without niqqud'), 'לשמור');
        await choosePartOfSpeech('Verb');
        expect(suggestButton().disabled).toBe(true);
        expect(status()).toBe('Pick the word’s Wiktionary entry, or type a meaning, first.');
      });
    });
  });
});
