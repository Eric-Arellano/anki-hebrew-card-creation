import { expect } from '@playwright/test';
import {
  attachImages,
  editorHeader,
  openEditor,
  openNoteFromDeck,
  pickWiktionaryEntry,
  saveBar,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test.describe('with Anki closed', () => {
  test.use({ anki: 'closed' });

  test('anki-unreachable', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('alert')).toBeVisible();
    await expectScreenshots(editorHeader(page), 'anki-unreachable');
  });
});

test.describe('with Claude off', () => {
  test.use({ claude: 'off' });

  test('without-claude', async ({ page }) => {
    await openEditor(page);
    await expectScreenshots(editorHeader(page), 'without-claude');
  });
});

test.describe('with the Anthropic account at its spend limit', () => {
  test.use({ anki: { scenario: 'claude-spend-limit' } });

  test('claude-spend-limit', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await pickWiktionaryEntry(page, 'book');
    await typeEnglishMeaning(page, 'book');
    await attachImages(page, 'Images', 'cat2-1024x676.jpg');
    await saveBar(page).getByRole('button', { name: 'Check only' }).click();
    await expect(editorHeader(page).getByText('reached its spend limit')).toBeVisible();
    await expectScreenshots(editorHeader(page), 'claude-spend-limit');
  });
});

test('editing', async ({ page }) => {
  await openNoteFromDeck(page, 'כלב');
  await expectScreenshots(editorHeader(page), 'editing');
});
