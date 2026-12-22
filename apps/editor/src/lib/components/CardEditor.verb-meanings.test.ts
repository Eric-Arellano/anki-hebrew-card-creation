// @vitest-environment jsdom

import type { VerbMeaningSuggestions } from '@anki-hebrew/card/ai/requests.ts';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import {
  chikaEntry,
  choosePartOfSpeech,
  choosePreposition,
  chosenPreposition,
  fillInputs,
  heldReply,
  input,
  renderConnectedEditor,
  throwClaudeDeclined,
  typeInto,
  verbMeaningsRequests,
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

// As Claude answered in trials of the prompt: once keeping the line and adding two meanings, and
// once overriding the preposition chosen.
const lishmorAdded: VerbMeaningSuggestions = {
  meanings: [
    { english: 'to keep, guard', preposition: 'את', fromRowIndex: 0, fromDefinitionIndices: [] },
    { english: 'to look after, protect', preposition: 'על', fromDefinitionIndices: [] },
    { english: 'to save (a file)', preposition: 'את', fromDefinitionIndices: [] },
  ],
};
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

function suggestButton() {
  return screen.getByRole('button', { name: 'Suggest meanings with Claude' }) as HTMLButtonElement;
}

function useButton() {
  return screen.getByRole('button', { name: 'Use these' }) as HTMLButtonElement;
}

function status() {
  return document.getElementById('verb-meanings-status')?.textContent?.trim();
}

async function clickSuggest() {
  await fireEvent.click(suggestButton());
  await waitFor(() => expect(suggestButton().getAttribute('aria-busy')).toBe('false'));
}

async function typeVerb(word: string, pointed: string, gloss: string) {
  await fillInputs({ word, pointed, gloss });
  await choosePartOfSpeech('Verb');
}

function meaningInputs(): string[] {
  return screen
    .getAllByLabelText(/^English meaning( \d+)?$/, { selector: 'input' })
    .map((element) => (element as HTMLInputElement).value);
}

describe('CardEditor', () => {
  describe('suggesting a verb’s meanings', () => {
    test('asks with the verb, its niqqud, and each meaning with any preposition chosen', async () => {
      await renderConnectedEditor({
        verbMeanings: () => lishmorSplit,
      });
      await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
      await choosePreposition('to help', 'אֶת');
      await clickSuggest();
      expect(verbMeaningsRequests()).toEqual([
        {
          word: 'לעזור',
          pointed: 'לַעֲזֹר',
          meanings: [{ english: 'to help', preposition: 'את' }],
          dictionaryDefinitions: [],
          dictionaryPrepositions: [],
        },
      ]);
    });

    test('asks without a preposition the human cleared', async () => {
      await renderConnectedEditor({
        verbMeanings: () => lishmorSplit,
      });
      await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
      await choosePreposition('to help', 'אֶת');
      await choosePreposition('to help', 'Choose…');
      expect(chosenPreposition('to help')).toBeUndefined();
      await clickSuggest();
      expect(verbMeaningsRequests()).toEqual([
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
      await renderConnectedEditor({
        lookup: {
          match: 'exact',
          candidates: [chikaEntry],
          titleHasEntry: true,
          staleIndex: false,
        },
      });
      await typeInto(input('Hebrew word, without niqqud'), 'חיכה');
      const dictionary = screen.getByRole('region', { name: 'Dictionary' });
      await fireEvent.click(await within(dictionary).findByRole('button', { name: /חִכָּה/ }));
      await clickSuggest();
      expect(verbMeaningsRequests()).toEqual([
        {
          word: 'לחכות',
          pointed: 'לְחַכּוֹת',
          meanings: [{ english: 'to wait, wait for [with לְ־ ‘for’]' }],
          dictionaryDefinitions: ['to wait, wait for [with לְ־ ‘for’]'],
          dictionaryPrepositions: ['ל'],
        },
      ]);
    });

    test('leaves the picked entry’s definition to check again after its row is replaced', async () => {
      await renderConnectedEditor({
        lookup: {
          match: 'exact',
          candidates: [chikaEntry],
          titleHasEntry: true,
          staleIndex: false,
        },
        verbMeanings: () => ({
          meanings: [
            {
              english: 'to wait for',
              preposition: 'ל',
              fromRowIndex: 0,
              fromDefinitionIndices: [0],
            },
          ],
        }),
      });
      await typeInto(input('Hebrew word, without niqqud'), 'חיכה');
      const dictionary = screen.getByRole('region', { name: 'Dictionary' });
      await fireEvent.click(await within(dictionary).findByRole('button', { name: /חִכָּה/ }));
      await clickSuggest();
      await fireEvent.click(useButton());
      expect(meaningInputs()).toEqual(['to wait for']);
      expect(
        screen.getByRole<HTMLInputElement>('checkbox', {
          name: 'to wait, wait for [with לְ־ ‘for’]',
        }).checked,
      ).toBe(false);
    });

    describe('when Claude splits a line', () => {
      test('shows where each part came from, and uses them with their prepositions', async () => {
        await renderConnectedEditor({ verbMeanings: () => lishmorSplit });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        const proposal = screen.getByRole('region', { name: 'Claude’s meanings' });
        expect(
          within(proposal)
            .getAllByRole('checkbox')
            .map((checkbox) => checkbox.closest('label')?.textContent?.replace(/\s+/g, ' ').trim()),
        ).toEqual([
          'to keep אֶת From your “to keep, guard”',
          'to guard, look after עַל From your “to keep, guard”',
        ]);

        await fireEvent.click(useButton());
        expect(meaningInputs()).toEqual(['to keep', 'to guard, look after']);
        expect(chosenPreposition('to keep')).toBe('אֶת');
        expect(chosenPreposition('to guard, look after')).toBe('עַל');
        expect(screen.queryByRole('region', { name: 'Claude’s meanings' })).toBeNull();
      });
    });

    describe('with a meaning unchecked', () => {
      test('leaves it out', async () => {
        await renderConnectedEditor({ verbMeanings: () => lishmorAdded });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        await fireEvent.click(screen.getByRole('checkbox', { name: /to save \(a file\)/ }));

        await fireEvent.click(useButton());
        expect(meaningInputs()).toEqual(['to keep, guard', 'to look after, protect']);
        expect(chosenPreposition('to look after, protect')).toBe('עַל');
      });
    });

    describe('when Claude overrides a preposition chosen', () => {
      test('says which was chosen, and why it changed', async () => {
        await renderConnectedEditor({ verbMeanings: () => laazorOverridden });
        await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
        await choosePreposition('to help', 'אֶת');
        await clickSuggest();
        const proposal = screen.getByRole('region', { name: 'Claude’s meanings' });
        expect(
          within(proposal).getByRole('checkbox', { name: 'to help לְ־ You chose אֶת' }),
        ).toBeTruthy();
        expect(within(proposal).getByText(/לעזור takes ל before the person helped/)).toBeTruthy();

        await fireEvent.click(screen.getByRole('checkbox', { name: /to help/ }));
        expect(useButton().disabled).toBe(true);
      });
    });

    describe('when Claude would change nothing', () => {
      test('says so, and shows nothing to use', async () => {
        await renderConnectedEditor({
          verbMeanings: () => ({
            meanings: [
              {
                english: 'to help',
                preposition: 'ל',
                fromRowIndex: 0,
                fromDefinitionIndices: [],
              },
            ],
          }),
        });
        await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
        await choosePreposition('to help', 'לְ־');
        await clickSuggest();
        expect(status()).toBe('Claude would keep the meanings and prepositions as they are.');
        expect(screen.queryByRole('button', { name: 'Use these' })).toBeNull();
      });
    });

    describe('when Claude would change nothing, but notes another preposition', () => {
      test('shows the note, with nothing to use', async () => {
        const note = 'על is as common here: שמח על ההצלחה.';
        await renderConnectedEditor({
          verbMeanings: () => ({
            meanings: [
              {
                english: 'to be happy about',
                preposition: 'ב',
                fromRowIndex: 0,
                fromDefinitionIndices: [],
                note,
              },
            ],
          }),
        });
        await typeVerb('לשמוח', 'לִשְׂמֹחַ', 'to be happy about');
        await choosePreposition('to be happy about', 'בְּ־');
        await clickSuggest();
        expect(status()).toBe(
          'Claude would keep your meanings and prepositions as they are, and left a note below.',
        );
        const proposal = screen.getByRole('region', { name: 'Claude’s meanings' });
        expect(within(proposal).getByText(note)).toBeTruthy();
        expect(within(proposal).queryByRole('checkbox')).toBeNull();
        expect(within(proposal).queryByRole('button', { name: 'Use these' })).toBeNull();
      });
    });

    describe('when the meanings change while Claude answers', () => {
      test('sets the answer aside, saying why', async () => {
        const { reply: verbMeanings, send } = heldReply<VerbMeaningSuggestions>();
        await renderConnectedEditor({ verbMeanings });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await fireEvent.click(suggestButton());
        await typeInto(input('English meaning'), 'to keep');
        send(lishmorSplit);
        await waitFor(() => expect(status()).toMatch(/while Claude was answering/));
        expect(screen.queryByRole('region', { name: 'Claude’s meanings' })).toBeNull();
      });
    });

    describe('when the meanings change after Claude answers', () => {
      test('keeps the answer to read, but not to use', async () => {
        await renderConnectedEditor({ verbMeanings: () => lishmorSplit });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        await typeInto(input('English meaning'), 'to keep');
        expect(screen.getByText(/You changed the meanings since Claude answered/)).toBeTruthy();
        expect(useButton().disabled).toBe(true);
      });
    });

    describe('when the call fails', () => {
      test('says why', async () => {
        await renderConnectedEditor({
          verbMeanings: throwClaudeDeclined,
        });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickSuggest();
        expect(status()).toBe("Claude couldn't suggest meanings. Claude declined to answer.");
        expect(suggestButton().disabled).toBe(false);
      });
    });

    describe('before Claude is asked', () => {
      test('says nothing under the button, and nothing again after Dismiss', async () => {
        await renderConnectedEditor({ verbMeanings: () => lishmorSplit });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        expect(status()).toBe('');

        await clickSuggest();
        await fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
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
  });
});
