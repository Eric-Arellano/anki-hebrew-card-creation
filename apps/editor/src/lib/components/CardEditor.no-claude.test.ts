// @vitest-environment jsdom
import { screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { LoadedNote } from '#lib/api/anki.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import {
  CARDS_FOR_DAG,
  choosePartOfSpeech,
  fillDag,
  fillInputs,
  input,
  kelevNote,
  pressCmdEnter,
  renderConnectedEditor,
  type ServerRequest,
  skipImage,
  typeInto,
  wholeText,
} from './CardEditor.harness.ts';

async function renderWithoutKey(replies: { notes?: LoadedNote[] } = {}, note?: LoadedNote) {
  return renderConnectedEditor(replies, note, { kind: 'noKey' });
}

function claudeRequests(requests: ServerRequest[]) {
  return requests.filter((request) => request.path.startsWith('/api/ai/'));
}

function buttonNames(): string[] {
  return screen.getAllByRole('button').map((button) => button.textContent?.trim() ?? '');
}

describe('CardEditor', () => {
  describe('without a Claude key', () => {
    test('says once, in the header, that Claude is off', async () => {
      await renderWithoutKey();
      expect(
        screen
          .getAllByText(/Claude is off/)
          .map((line) => line.textContent?.replace(/\s+/g, ' ').trim()),
      ).toEqual([
        'Claude is off. Claude could suggest hints and check each word, for ~$0.01 a click.',
      ]);
    });

    test('offers nothing that asks Claude, even for a verb', async () => {
      await renderWithoutKey();
      await fillInputs({ word: 'דיבר', pointed: 'דִּבֵּר', gloss: 'speak' });
      await choosePartOfSpeech('Verb');

      expect(screen.getByRole('heading', { name: 'Hints and examples' })).toBeTruthy();
      expect(buttonNames().filter((name) => /Claude|[Cc]heck/.test(name))).toEqual([]);
      expect(screen.queryByText(CLAUDE_CALL_COST)).toBeNull();
      expect(screen.getByRole('button', { name: 'Add' }).className).toContain('button-primary');
    });

    test('adds a note through the review, without asking Claude', async () => {
      const requests = await renderWithoutKey();
      await fillDag();
      await skipImage();
      await pressCmdEnter();
      expect(screen.getByText(wholeText(CARDS_FOR_DAG))).toBeTruthy();
      expect(screen.queryByRole('region', { name: "Claude's check" })).toBeNull();

      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(claudeRequests(requests)).toEqual([]);
    });

    test('saves an edit through the review, without asking Claude', async () => {
      const requests = await renderWithoutKey({ notes: [kelevNote()] }, kelevNote());
      await typeInto(input('English meaning'), 'hound');
      expect(buttonNames().filter((name) => /Claude|[Cc]heck/.test(name))).toEqual([]);
      expect(screen.getByRole('button', { name: 'Save' }).className).toContain('button-primary');
      await pressCmdEnter();
      expect(screen.getByText('Saving will change these fields in Anki:')).toBeTruthy();

      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(claudeRequests(requests)).toEqual([]);
    });
  });
});
