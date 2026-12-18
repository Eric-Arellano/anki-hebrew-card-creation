// @vitest-environment jsdom

import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { input, renderConnectedEditor, typeInto } from './CardEditor.harness.ts';

// As the lookup answers for אמר from the fixture dictionary.
const amarEntry: DictionaryCandidate = {
  id: 14,
  title: 'אמר',
  pointed: 'אָמַר',
  wiktionaryPartOfSpeech: 'verb',
  definitions: ['to say, tell', 'to intend', 'to mean'],
  roots: ['א־מ־ר'],
  alternatives: [],
  partOfSpeech: 'verb',
  verb: {
    binyan: "pa'al",
    infinitives: [
      { pointed: 'לוֹמַר', unpointed: 'לומר' },
      { pointed: 'לֵאמֹר', unpointed: 'לאמור' },
    ],
    presents: ['אוֹמֵר'],
    futures: ['יֹאמַר'],
    prepositions: [],
  },
};

function englishMeanings(): string[] {
  return screen
    .getAllByRole('textbox', { name: /^English meaning/ })
    .map((element) => (element as HTMLInputElement).value);
}

function definition(name: string): HTMLInputElement {
  const list = screen.getByRole('group', { name: /^Wiktionary's meanings of/ });
  return within(list).getByRole('checkbox', { name }) as HTMLInputElement;
}

async function pickAmar() {
  await renderConnectedEditor({
    lookup: { match: 'exact', candidates: [amarEntry], titleHasEntry: true, staleIndex: false },
  });
  await typeInto(input('Hebrew word, without niqqud'), 'אמר');
  const dictionary = screen.getByRole('region', { name: 'Dictionary' });
  await fireEvent.click(await within(dictionary).findByRole('button', { name: /אָמַר/ }));
}

describe('CardEditor', () => {
  describe("with Wiktionary's meanings of the entry picked", () => {
    test('adds each one checked to Meanings, and removes it when unchecked', async () => {
      await pickAmar();
      expect(englishMeanings()).toEqual(['']);

      await fireEvent.click(definition('to say, tell'));
      await fireEvent.click(definition('to mean'));
      expect(englishMeanings()).toEqual(['to say, tell', 'to mean']);
      expect(definition('to say, tell').checked).toBe(true);
      expect(definition('to intend').checked).toBe(false);

      await fireEvent.click(definition('to say, tell'));
      expect(englishMeanings()).toEqual(['to mean']);
      expect(definition('to say, tell').checked).toBe(false);
    });

    test('unchecks one whose meaning is edited after adding', async () => {
      await pickAmar();
      await fireEvent.click(definition('to say, tell'));
      await typeInto(input('English meaning'), 'to say');
      expect(definition('to say, tell').checked).toBe(false);
    });

    test('hides them after choosing another', async () => {
      await pickAmar();
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      expect(screen.queryByRole('group', { name: /^Wiktionary's meanings of/ })).toBeNull();
    });
  });
});
