// @vitest-environment jsdom

import { noteInfo } from '@anki-hebrew/anki/testing/real-notes.ts';
import { type SpendLimit, SpendLimitError } from '@anki-hebrew/claude/client.ts';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { MISSING_NOTE_MESSAGE } from '#lib/anki/notes.ts';
import {
  addToDeck,
  fillDag,
  input,
  noteField,
  skipImage,
  typeInto,
} from '#lib/components/testing/editor-page.ts';
import { type ServerReplies, stubServer } from '#lib/components/testing/stub-server.ts';
import { loadedNote } from '#tests/real-notes.ts';
import { stubImageDecoding } from '#tests/stub-image-decoding.ts';
import Page from './+page.svelte';

async function renderPage(replies: ServerReplies = {}) {
  const requests = stubServer(replies);
  render(Page, { data: { claude: { kind: 'ready' } }, params: {} });
  await screen.findByText('Connected to Anki');
  return requests;
}

const kelev = loadedNote('כלב');

// The deck check finds כלב, and Anki holds it.
async function renderPageFindingKelev(replies: ServerReplies = {}) {
  const requests = await renderPage({
    ...replies,
    foundByWord: [noteInfo('כלב')],
    notes: [kelev],
  });
  await typeInto(input('Hebrew word, without niqqud'), 'כלב');
  return requests;
}

async function clickFoundNote() {
  const check = screen.getByRole('region', { name: 'Already in the deck' });
  await fireEvent.click(await within(check).findByRole('button', { name: /כֶּלֶב/ }));
}

describe('the page', () => {
  describe('before anything is added', () => {
    test('offers no next word, and starts in the word input', async () => {
      await renderPage();
      expect(screen.queryByRole('button', { name: 'Next word' })).toBeNull();
      expect(document.activeElement).toBe(input('Hebrew word, without niqqud'));
    });
  });

  describe('after adding a note', () => {
    async function addNote() {
      const requests = await renderPage();
      await fillDag();
      await typeInto(noteField('Notes'), 'freshwater');
      await skipImage();
      await addToDeck(requests);
    }

    test('keeps the note, in case it needs fixing and saving again', async () => {
      await addNote();
      expect(input('Hebrew word, without niqqud').value).toBe('דג');
      expect(noteField('Notes').value).toBe('freshwater');
    });

    test('focuses Next word, so Enter is all it takes', async () => {
      await addNote();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next word' }));
    });

    describe('on Next word', () => {
      test('starts over with every input blank and the word focused', async () => {
        await addNote();
        await fireEvent.click(screen.getByRole('button', { name: 'Next word' }));
        await screen.findByText('Connected to Anki');

        expect(input('Hebrew word, without niqqud').value).toBe('');
        expect(input('English meaning').value).toBe('');
        expect(screen.queryByLabelText('Notes', { selector: 'textarea' })).toBeNull();
        expect(screen.queryByText('Added to the deck.')).toBeNull();
        expect(document.activeElement).toBe(input('Hebrew word, without niqqud'));
      });

      test('asks for an image again, rather than keeping the last tick', async () => {
        await addNote();
        await fireEvent.click(screen.getByRole('button', { name: 'Next word' }));
        await screen.findByText('Connected to Anki');

        const noImage = screen.getByRole('checkbox', { name: 'No image for this word' });
        expect((noImage as HTMLInputElement).checked).toBe(false);
        expect(screen.getByText('Fill in the starred fields.')).toBeTruthy();
      });
    });
  });

  describe('on clicking a note in the deck check', () => {
    test('opens it in the editor', async () => {
      await renderPageFindingKelev();
      await clickFoundNote();
      expect(await screen.findByRole('heading', { name: 'Editing כֶּלֶב' })).toBeTruthy();
      expect(input('English meaning').value).toBe('dog');
      expect(input('Hebrew word, with niqqud').value).toBe('כֶּלֶב');
    });

    describe('after typing more than the word', () => {
      async function typeAndClick() {
        await renderPageFindingKelev();
        await typeInto(input('English meaning'), 'hound');
        await clickFoundNote();
      }

      test('asks before replacing the draft', async () => {
        await typeAndClick();
        expect(screen.getByRole('alert').textContent).toContain("replaces what you've typed");
        expect(document.activeElement).toBe(
          screen.getByRole('button', { name: 'Replace and edit' }),
        );
        await fireEvent.click(screen.getByRole('button', { name: 'Replace and edit' }));
        expect(await screen.findByRole('heading', { name: 'Editing כֶּלֶב' })).toBeTruthy();
        expect(input('English meaning').value).toBe('dog');
      });

      test('keeps the draft when cancelled', async () => {
        await typeAndClick();
        await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(screen.queryByRole('heading', { name: /^Editing/ })).toBeNull();
        expect(input('English meaning').value).toBe('hound');
      });
    });

    describe('after a recording of the word attaches itself from Downloads', () => {
      test('opens it without asking', async () => {
        URL.createObjectURL = vi.fn(() => 'blob:recording');
        URL.revokeObjectURL = vi.fn();
        const download = 'pronunciation_he_כלב.mp3';
        await renderPageFindingKelev({
          forvoDownloads: () => ({
            kind: 'found',
            downloads: [{ filename: download, storeAs: download }],
          }),
        });
        await screen.findByText(download);
        await clickFoundNote();
        expect(await screen.findByRole('heading', { name: 'Editing כֶּלֶב' })).toBeTruthy();
      });
    });

    describe('after adding a word with an image', () => {
      test('opens it without asking, since Anki holds the image', async () => {
        stubImageDecoding();
        URL.createObjectURL = vi.fn(() => 'blob:image');
        URL.revokeObjectURL = vi.fn();
        const requests = await renderPageFindingKelev();
        await fillDag();
        await fireEvent.paste(window, {
          clipboardData: {
            items: [
              {
                kind: 'file',
                type: 'image/png',
                getAsFile: () => new File(['png'], 'dag.png', { type: 'image/png' }),
              },
            ],
          },
        });
        await screen.findByRole('img');
        await addToDeck(requests);

        await clickFoundNote();
        expect(await screen.findByRole('heading', { name: 'Editing כֶּלֶב' })).toBeTruthy();
      });
    });

    describe('when Anki no longer has the note', () => {
      test('says so, and keeps the draft', async () => {
        await renderPage({ foundByWord: [noteInfo('כלב')] });
        await typeInto(input('Hebrew word, without niqqud'), 'כלב');
        await clickFoundNote();
        expect((await screen.findByRole('alert')).textContent).toBe(MISSING_NOTE_MESSAGE);
        expect(screen.queryByRole('heading', { name: /^Editing/ })).toBeNull();
      });
    });
  });

  describe('once Claude reaches the spend limit', () => {
    async function addWithCheckAtLimit(spendLimit: SpendLimit = 'own') {
      const requests = await renderPage({
        check: () => {
          throw new SpendLimitError(spendLimit);
        },
      });
      await fillDag();
      await skipImage();
      await addToDeck(requests);
      return requests;
    }

    test('says so once, in the header, and still adds the note', async () => {
      const requests = await addWithCheckAtLimit();
      expect(
        screen
          .getAllByText(/Claude is off/)
          .map((line) => line.textContent?.replace(/\s+/g, ' ').trim()),
      ).toEqual([
        'Claude is off because the Anthropic account reached its spend limit. Adding and saving still work. Raise the limit, then reload.',
      ]);
      expect(screen.getByRole('link', { name: 'Raise the limit' }).getAttribute('href')).toBe(
        'https://platform.claude.com/settings/spend-limits',
      );
      expect(requests.filter(({ path }) => path === '/api/anki/notes')).toHaveLength(1);
    });

    test('offers no raise for the cap of its tier, which only a new month lifts', async () => {
      await addWithCheckAtLimit('tier');
      expect(
        screen
          .getByText(/Claude is off/)
          .textContent?.replace(/\s+/g, ' ')
          .trim(),
      ).toBe(
        "Claude is off because the Anthropic account used up this month's allowance. Adding and saving still work, and Claude is back next month.",
      );
      expect(screen.queryByRole('link', { name: 'Raise the limit' })).toBeNull();
    });

    test('keeps Claude off for the next word', async () => {
      await addWithCheckAtLimit();
      await fireEvent.click(screen.getByRole('button', { name: 'Next word' }));
      await screen.findByText('Connected to Anki');

      expect(screen.getByText(/Claude is off/)).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Check and add' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
    });
  });

  describe('on Start a new word while editing', () => {
    test('starts a new note with every input blank', async () => {
      await renderPageFindingKelev();
      await clickFoundNote();
      await screen.findByRole('heading', { name: 'Editing כֶּלֶב' });
      await fireEvent.click(screen.getByRole('button', { name: 'Start a new word' }));
      await screen.findByText('Connected to Anki');

      expect(screen.queryByRole('heading', { name: /^Editing/ })).toBeNull();
      expect(input('Hebrew word, without niqqud').value).toBe('');
      expect(input('English meaning').value).toBe('');
    });
  });
});
