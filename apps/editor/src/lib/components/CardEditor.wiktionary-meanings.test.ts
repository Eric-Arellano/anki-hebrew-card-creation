// @vitest-environment jsdom

import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import {
  amarEntry,
  chikaEntry,
  input,
  renderConnectedEditor,
  typeInto,
} from './CardEditor.harness.ts';

function englishMeanings(): string[] {
  return screen
    .getAllByRole('textbox', { name: /^English meaning/ })
    .map((element) => (element as HTMLInputElement).value);
}

function definition(name: string): HTMLInputElement {
  const list = screen.getByRole('group', { name: /^Wiktionary's meanings of/ });
  return within(list).getByRole('checkbox', { name }) as HTMLInputElement;
}

async function pick(entry: DictionaryCandidate) {
  await renderConnectedEditor({
    lookup: { match: 'exact', candidates: [entry], titleHasEntry: true, staleIndex: false },
  });
  await typeInto(input('Hebrew word, without niqqud'), entry.title);
  const dictionary = screen.getByRole('region', { name: 'Dictionary' });
  await fireEvent.click(
    await within(dictionary).findByRole('button', { name: new RegExp(entry.pointed ?? '') }),
  );
}

describe('CardEditor', () => {
  describe("with Wiktionary's meanings of the entry picked", () => {
    test('adds each one checked to Meanings, and removes it when unchecked', async () => {
      await pick(amarEntry);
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

    test('keeps one checked after its meaning is edited, and the edit after unchecking', async () => {
      await pick(amarEntry);
      await fireEvent.click(definition('to say, tell'));
      await typeInto(input('English meaning'), 'to say');
      expect(definition('to say, tell').checked).toBe(true);

      await fireEvent.click(definition('to say, tell'));
      expect(englishMeanings()).toEqual(['']);
      await fireEvent.click(definition('to say, tell'));
      expect(englishMeanings()).toEqual(['to say']);
    });

    test('unchecks one whose row is removed', async () => {
      await pick(amarEntry);
      await fireEvent.click(definition('to say, tell'));
      await fireEvent.click(definition('to mean'));
      await fireEvent.click(screen.getByRole('button', { name: 'Remove English meaning' }));
      expect(englishMeanings()).toEqual(['to mean']);
      expect(definition('to say, tell').checked).toBe(false);
    });

    test('keeps the focus on a checkbox as it is checked', async () => {
      await pick(amarEntry);
      const checkbox = definition('to mean');
      checkbox.focus();
      await fireEvent.click(checkbox);
      expect(document.activeElement).toBe(definition('to mean'));
    });

    test('hides them after choosing another', async () => {
      await pick(amarEntry);
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      expect(screen.queryByRole('group', { name: /^Wiktionary's meanings of/ })).toBeNull();
    });
  });

  describe('with an entry of one definition picked', () => {
    test('fills Meanings with it, checked', async () => {
      await pick(chikaEntry);
      expect(englishMeanings()).toEqual(['to wait, wait for [with לְ־ ‘for’]']);
      expect(definition('to wait, wait for [with לְ־ ‘for’]').checked).toBe(true);
    });

    test('empties Meanings again after choosing another', async () => {
      await pick(chikaEntry);
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      expect(englishMeanings()).toEqual(['']);
    });
  });
});
