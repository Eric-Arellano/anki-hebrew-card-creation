// @vitest-environment jsdom
import { screen } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { LoadedNote } from '#lib/api/anki.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import {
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
      expect(screen.getAllByText(/Claude is off/).map((line) => line.textContent)).toEqual([
        'Claude is off until ANTHROPIC_API_KEY is set',
      ]);
    });

    test('offers nothing that asks Claude, even for a verb', async () => {
      await renderWithoutKey();
      await fillInputs({ word: 'דיבר', pointed: 'דִּבֵּר', gloss: 'speak' });
      await choosePartOfSpeech('Verb');

      expect(screen.getByRole('heading', { name: 'Hints and examples' })).toBeTruthy();
      expect(buttonNames().filter((name) => /Claude|Check (and|only)/.test(name))).toEqual([]);
      expect(screen.queryByText(CLAUDE_CALL_COST)).toBeNull();
      expect(screen.getByRole('button', { name: 'Add without check' }).className).toContain(
        'button-primary',
      );
    });

    test('adds a note through the review, without asking Claude', async () => {
      const requests = await renderWithoutKey();
      await fillDag();
      await skipImage();
      await pressCmdEnter();
      expect(
        screen.getByText('Ready to add. Nothing goes into your deck until you click Add to deck.'),
      ).toBeTruthy();
      expect(screen.queryByRole('region', { name: "Claude's check" })).toBeNull();

      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(claudeRequests(requests)).toEqual([]);
    });

    test('saves an edit through the review, without asking Claude', async () => {
      const requests = await renderWithoutKey({ notes: [kelevNote()] }, kelevNote());
      await typeInto(input('English meaning'), 'hound');
      await pressCmdEnter();
      expect(screen.getByText('Saving changes these fields in Anki:')).toBeTruthy();

      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(claudeRequests(requests)).toEqual([]);
    });
  });
});
