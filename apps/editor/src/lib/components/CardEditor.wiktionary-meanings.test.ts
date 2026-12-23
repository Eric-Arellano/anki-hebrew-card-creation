// @vitest-environment jsdom

import { realEntry } from '@anki-hebrew/dictionary/testing/real-entries.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import { input, renderConnectedEditor, typeInto } from './CardEditor.harness.ts';

const amarEntry = realEntry('אמר', 'verb');
const chikaEntry = realEntry('חיכה', 'verb');

function englishMeanings(): string[] {
  return screen
    .queryAllByRole('textbox', { name: /^English meaning/ })
    .map((element) => (element as HTMLInputElement).value);
}

function definition(name: string): HTMLInputElement {
  const list = screen.getByRole('group', { name: /^English meaning/ });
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
    test('starts each one checked, as a row, which turns into text when unchecked', async () => {
      await pick(amarEntry);
      expect(englishMeanings()).toEqual(['to say, tell', 'to intend', 'to mean']);
      expect(definition('to say, tell').checked).toBe(true);
      expect(screen.queryByRole('button', { name: /^(Remove|Clear) English meaning/ })).toBeNull();

      await fireEvent.click(definition('to say, tell'));
      expect(englishMeanings()).toEqual(['to intend', 'to mean']);
      expect(definition('to say, tell').checked).toBe(false);

      await fireEvent.click(definition('to say, tell'));
      expect(englishMeanings()).toEqual(['to say, tell', 'to intend', 'to mean']);
    });

    test('shows no blank row once none is checked, and links the save bar to the list', async () => {
      await pick(amarEntry);
      for (const name of ['to say, tell', 'to intend', 'to mean']) {
        await fireEvent.click(definition(name));
      }
      expect(englishMeanings()).toEqual([]);
      await fireEvent.click(screen.getByRole('link', { name: 'English meaning' }));
      expect(document.activeElement).toBe(definition('to say, tell'));
    });

    test('lets the learner remove a blank row they added while none is checked', async () => {
      await pick(chikaEntry);
      await fireEvent.click(definition('to wait, wait for [with לְ־ ‘for’]'));
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      expect(englishMeanings()).toEqual(['']);
      await fireEvent.click(screen.getByRole('button', { name: 'Remove English meaning' }));
      expect(englishMeanings()).toEqual([]);
    });

    test('names one after its meaning as edited, and keeps the edit after unchecking', async () => {
      await pick(amarEntry);
      await typeInto(input('English meaning'), 'to say');
      expect(definition('to say').checked).toBe(true);

      await fireEvent.click(definition('to say'));
      expect(englishMeanings()).toEqual(['to intend', 'to mean']);
      await fireEvent.click(definition('to say'));
      expect(englishMeanings()).toEqual(['to say', 'to intend', 'to mean']);
    });

    test("names an emptied one after Wiktionary's wording", async () => {
      await pick(amarEntry);
      await typeInto(input('English meaning 3'), '');
      expect(definition('to mean').checked).toBe(true);
    });

    test('gives a typed meaning a button to remove it, after the ones checked', async () => {
      await pick(amarEntry);
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 4'), 'to order');
      expect(englishMeanings()).toEqual(['to say, tell', 'to intend', 'to mean', 'to order']);

      await fireEvent.click(screen.getByRole('button', { name: 'Remove English meaning 4' }));
      expect(englishMeanings()).toEqual(['to say, tell', 'to intend', 'to mean']);
    });

    test('keeps the focus on a checkbox as it is unchecked', async () => {
      await pick(amarEntry);
      const checkbox = definition('to mean');
      checkbox.focus();
      await fireEvent.click(checkbox);
      expect(document.activeElement).toBe(definition('to mean'));
      expect(definition('to mean')).toBe(checkbox);
    });

    test('keeps the focus on the arrows of a meaning as it moves', async () => {
      await pick(amarEntry);
      const last = screen.getByRole('button', { name: 'Move English meaning 3 up' });
      last.focus();
      await fireEvent.click(last);
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Move English meaning 2 up');

      await fireEvent.click(last);
      expect(englishMeanings()).toEqual(['to mean', 'to say, tell', 'to intend']);
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Move English meaning down');
    });

    test('hides them after choosing another', async () => {
      await pick(amarEntry);
      await fireEvent.click(screen.getByRole('button', { name: 'Undo and choose another' }));
      const list = screen.getByRole('group', { name: /^English meaning/ });
      expect(within(list).queryByRole('checkbox')).toBeNull();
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
