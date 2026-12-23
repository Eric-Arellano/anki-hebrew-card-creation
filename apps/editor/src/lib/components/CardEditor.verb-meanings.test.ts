// @vitest-environment jsdom

import type { VerbMeaningSuggestions } from '@anki-hebrew/card/ai/requests.ts';
import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import {
  choosePartOfSpeech,
  choosePreposition,
  chosenPreposition,
  descriptions,
  fillInputs,
  heldReply,
  input,
  renderConnectedEditor,
  throwClaudeDeclined,
  typeInto,
  verbMeaningsRequests,
  wholeText,
} from './CardEditor.harness.ts';

const amarEntry = realEntry('אמר', 'verb');
const yashavEntry = realEntry('ישב', 'verb');
const chikaEntry = realEntry('חיכה', 'verb');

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

// As Claude overrode the preposition chosen, in a trial of the prompt.
const laazorOverridden: VerbMeaningSuggestions = {
  meanings: [
    {
      english: 'to help',
      preposition: 'ל',
      fromRowIndex: 0,
      fromDefinitionIndices: [],
      note: 'לעזור takes ל before the person helped (עוזר לו).',
    },
  ],
};

// What Claude skips stays as Wiktionary wrote it, so only part of the reply in
// `tests/fixtures/claude/verb-meanings-amar.json`.
const amarSplit: VerbMeaningSuggestions = {
  meanings: [
    { english: 'to say', preposition: 'את', fromDefinitionIndices: [0] },
    { english: 'to tell (someone)', preposition: 'ל', fromDefinitionIndices: [0] },
  ],
};

// Part of the reply in `tests/fixtures/claude/verb-meanings-yashav.json`.
const yashavCombined: VerbMeaningSuggestions = {
  meanings: [
    {
      english: 'to sit, sit down',
      preposition: 'none',
      fromDefinitionIndices: [0, 1],
      separately: [
        { definitionIndex: 0, english: 'to be sitting' },
        { definitionIndex: 1, english: 'to sit down' },
      ],
    },
  ],
};

function improveButton() {
  return screen.getByRole('button', { name: 'Improve with Claude' }) as HTMLButtonElement;
}

function queryImproveButton() {
  return screen.queryByRole('button', { name: 'Improve with Claude' });
}

function status() {
  return descriptions(improveButton()).at(-1);
}

/** Clicks the button, and waits for Claude's answer, which takes the button away if it did all. */
async function clickImprove() {
  await fireEvent.click(improveButton());
  await waitFor(() => expect(queryImproveButton()?.getAttribute('aria-busy')).not.toBe('true'));
}

async function typeVerb(word: string, pointed: string, gloss: string) {
  await fillInputs({ word, pointed, gloss });
  await choosePartOfSpeech('Verb');
}

async function pickEntry(entry: DictionaryCandidate) {
  await typeInto(input('Hebrew word, without niqqud'), entry.title);
  const dictionary = screen.getByRole('region', { name: 'Dictionary' });
  await fireEvent.click(
    await within(dictionary).findByRole('button', { name: new RegExp(entry.pointed ?? '') }),
  );
}

function lookupOf(entry: DictionaryCandidate) {
  return { match: 'exact' as const, candidates: [entry], titleHasEntry: true, staleIndex: false };
}

function meaningsList() {
  return screen.getByRole('group', { name: /^English meaning/ });
}

function meaningInputs(): string[] {
  return screen
    .getAllByLabelText(/^English meaning( \d+)?$/, { selector: 'input' })
    .map((element) => (element as HTMLInputElement).value);
}

/** Each checkbox's words, with whether it is checked. */
function choices(): [string, boolean][] {
  return within(meaningsList())
    .queryAllByRole<HTMLInputElement>('checkbox')
    .map((checkbox) => [
      checkbox.closest('label')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      checkbox.checked,
    ]);
}

describe('CardEditor', () => {
  describe('improving a verb’s meanings', () => {
    test('asks with the verb, its niqqud, and each meaning with any preposition chosen', async () => {
      await renderConnectedEditor({
        verbMeanings: () => lishmorSplit,
      });
      await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
      await choosePreposition('to help', 'אֶת');
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 2'), 'to assist');
      await clickImprove();
      expect(verbMeaningsRequests()).toEqual([
        {
          word: 'לעזור',
          pointed: 'לַעֲזֹר',
          meanings: [{ english: 'to help', preposition: 'את' }, { english: 'to assist' }],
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
      await clickImprove();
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

    test('asks with the picked entry’s definitions and prepositions', async () => {
      await renderConnectedEditor({ lookup: lookupOf(chikaEntry) });
      await pickEntry(chikaEntry);
      await clickImprove();
      expect(verbMeaningsRequests()).toEqual([
        {
          word: 'לחכות',
          pointed: 'לְחַכּוֹת',
          meanings: [],
          dictionaryDefinitions: [
            { english: 'to wait, wait for [with לְ־ ‘for’]', isCovered: false },
          ],
          dictionaryPrepositions: ['ל'],
        },
      ]);
    });

    describe('with a definition Claude makes two meanings of', () => {
      async function improveAmar() {
        await renderConnectedEditor({
          lookup: lookupOf(amarEntry),
          verbMeanings: () => amarSplit,
        });
        await pickEntry(amarEntry);
        await typeInto(input('Infinitive, without niqqud'), 'לומר');
        for (const name of ['to intend', 'to mean']) {
          await fireEvent.click(within(meaningsList()).getByRole('checkbox', { name }));
        }
        await clickImprove();
      }

      test('puts both on the card in its place, and leaves the rest unchecked', async () => {
        await improveAmar();
        expect(choices()).toEqual([
          ['to say', true],
          ['to tell (someone)', true],
          ['to intend', false],
          ['to mean', false],
        ]);
        expect(meaningInputs()).toEqual(['to say', 'to tell (someone)']);
        expect(chosenPreposition('to say')).toBe('אֶת');
        expect(chosenPreposition('to tell (someone)')).toBe('לְ־');
        expect(
          within(meaningsList()).getAllByText(wholeText('Wiktionary: “to say, tell” · Use this')),
        ).toHaveLength(1);
        expect(
          within(meaningsList()).getAllByText(wholeText('Split by Claude from “to say, tell”')),
        ).toHaveLength(1);
      });

      test('swaps between the two wordings, keeping an edit to each', async () => {
        await improveAmar();
        await typeInto(input('English meaning'), 'to say aloud');
        const useThis = within(meaningsList()).getByRole('button', { name: /^Use this/ });
        useThis.focus();
        await fireEvent.click(useThis);
        expect(meaningInputs()).toEqual(['to say, tell', 'to tell (someone)']);
        expect(chosenPreposition('to say, tell')).toBe('אֶת');
        expect(document.activeElement).toBe(useThis);
        expect(
          within(meaningsList()).getByText(
            wholeText('Claude, with your edits: “to say aloud” · Use this'),
          ),
        ).toBeTruthy();

        await fireEvent.click(useThis);
        expect(meaningInputs()).toEqual(['to say aloud', 'to tell (someone)']);
        expect(
          within(meaningsList()).getByText(wholeText('Wiktionary: “to say, tell” · Use this')),
        ).toBeTruthy();
      });

      test('leaves nothing for the button to do', async () => {
        await improveAmar();
        expect(queryImproveButton()).toBeNull();
      });

      test('goes with the rest once the entry is undone', async () => {
        await improveAmar();
        await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
        expect(choices()).toEqual([]);
      });
    });

    describe('with definitions Claude combines', () => {
      test('separates them and combines them again, keeping the focus on the way back', async () => {
        await renderConnectedEditor({
          lookup: lookupOf(yashavEntry),
          verbMeanings: () => yashavCombined,
        });
        await pickEntry(yashavEntry);
        await clickImprove();
        const settle = 'to settle, to establish a residence';
        expect(meaningInputs()).toEqual(['to sit, sit down', settle]);

        await fireEvent.click(within(meaningsList()).getByRole('button', { name: 'Separate' }));
        expect(meaningInputs()).toEqual(['to be sitting', 'to sit down', settle]);
        expect(
          within(meaningsList()).getByText(
            wholeText('Claude combined these 2 as “to sit, sit down” · Combine again'),
          ),
        ).toBeTruthy();
        const combineAgain = within(meaningsList()).getByRole('button', { name: 'Combine again' });
        await waitFor(() => expect(document.activeElement).toBe(combineAgain));

        await fireEvent.click(combineAgain);
        expect(meaningInputs()).toEqual(['to sit, sit down', settle]);
        await waitFor(() =>
          expect(document.activeElement).toBe(
            within(meaningsList()).getByRole('button', { name: 'Separate' }),
          ),
        );
      });

      test('hides the way back while another meaning is between them', async () => {
        await renderConnectedEditor({
          lookup: lookupOf(yashavEntry),
          verbMeanings: () => yashavCombined,
        });
        await pickEntry(yashavEntry);
        await clickImprove();
        await fireEvent.click(within(meaningsList()).getByRole('button', { name: 'Separate' }));
        const moveUp = within(meaningsList()).getByRole('button', {
          name: 'Move English meaning 3 up',
        });
        moveUp.focus();
        await fireEvent.click(moveUp);
        expect(within(meaningsList()).queryByRole('button', { name: 'Combine again' })).toBeNull();
        await waitFor(() => expect(document.activeElement).toBe(moveUp));

        await fireEvent.click(moveUp);
        expect(within(meaningsList()).getByRole('button', { name: 'Combine again' })).toBeTruthy();
      });
    });

    describe('with a meaning the learner typed', () => {
      test('fills its preposition, and adds the other meaning', async () => {
        await renderConnectedEditor({ verbMeanings: () => lishmorSplit });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        const row = input('English meaning');
        await fireEvent.click(improveButton());
        row.focus();
        await waitFor(() => expect(queryImproveButton()).toBeNull());
        expect(meaningInputs()).toEqual(['to keep, guard', 'to guard, look after']);
        expect(chosenPreposition('to keep, guard')).toBe('אֶת');
        expect(choices()).toEqual([['to guard, look after', true]]);
        expect(within(meaningsList()).getByText('Added by Claude')).toBeTruthy();
        expect(document.activeElement).toBe(row);
        expect(input('English meaning')).toBe(row);
      });

      test('brings the button back for another one', async () => {
        await renderConnectedEditor({ verbMeanings: () => lishmorSplit });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        expect(queryImproveButton()).toBeNull();
        await typeInto(input('English meaning 3'), 'to save');
        expect(queryImproveButton()).not.toBeNull();
      });
    });

    describe('when Claude disagrees with a preposition chosen', () => {
      test('keeps it, and says so until another is chosen', async () => {
        await renderConnectedEditor({ verbMeanings: () => laazorOverridden });
        await typeVerb('לעזור', 'לַעֲזֹר', 'to help');
        await choosePreposition('to help', 'אֶת');
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'to assist');
        await clickImprove();
        expect(chosenPreposition('to help')).toBe('אֶת');
        const note = 'Claude would choose “לְ־”. לעזור takes ל before the person helped (עוזר לו).';
        expect(screen.getByText(wholeText(note))).toBeTruthy();

        await choosePreposition('to help', 'לְ־');
        expect(screen.queryByText(wholeText(note))).toBeNull();
      });
    });

    describe('when a meaning is still without a preposition', () => {
      test('says so by the button', async () => {
        await renderConnectedEditor({ verbMeanings: () => ({ meanings: [] }) });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        expect(status()).toBe(
          'A meaning still has no preposition. ' +
            'Choose one, or click “Improve with Claude” to ask again.',
        );
      });
    });

    describe('when the learner types while Claude answers', () => {
      test('loses nothing typed', async () => {
        const { reply: verbMeanings, send } = heldReply<VerbMeaningSuggestions>();
        await renderConnectedEditor({ verbMeanings });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await fireEvent.click(improveButton());
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'to save');
        send(lishmorSplit);
        await waitFor(() => expect(chosenPreposition('to keep, guard')).toBe('אֶת'));
        expect(meaningInputs()).toEqual(['to keep, guard', 'to save', 'to guard, look after']);
      });
    });

    describe('when the word changes while Claude answers', () => {
      test('drops the answer, saying why', async () => {
        const { reply: verbMeanings, send } = heldReply<VerbMeaningSuggestions>();
        await renderConnectedEditor({ verbMeanings });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await fireEvent.click(improveButton());
        await typeInto(input('Infinitive, without niqqud'), 'לעזור');
        send(lishmorSplit);
        await waitFor(() => expect(status()).toMatch(/^You changed the word while Claude/));
        expect(chosenPreposition('to keep, guard')).toBeUndefined();
        expect(choices()).toEqual([]);
      });
    });

    describe('when the call fails', () => {
      test('says why', async () => {
        await renderConnectedEditor({
          verbMeanings: throwClaudeDeclined,
        });
        await typeVerb('לשמור', 'לִשְׁמֹר', 'to keep, guard');
        await clickImprove();
        expect(status()).toBe("Claude couldn't improve the meanings. Claude declined to answer.");
        expect(improveButton().disabled).toBe(false);
      });
    });

    describe('before there is a meaning', () => {
      test('shows no button', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Verb');
        expect(queryImproveButton()).toBeNull();
      });
    });

    describe('before there is a verb', () => {
      test('is disabled, saying why', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Verb');
        await typeInto(input('English meaning'), 'to keep');
        expect(improveButton().disabled).toBe(true);
        expect(status()).toBe('Type the verb first.');
      });
    });
  });
});
