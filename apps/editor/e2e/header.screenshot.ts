import { expect } from '@playwright/test';
import {
  attachImages,
  header,
  openEditor,
  openNote,
  pickEntry,
  saveBar,
  typeMeaning,
  typeWord,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test.describe('with Anki closed', () => {
  test.use({ anki: 'closed' });

  test('anki-unreachable', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('alert')).toBeVisible();
    await expectScreenshots(header(page), 'anki-unreachable');
  });
});

test.describe('with Claude off', () => {
  test.use({ claude: 'off' });

  test('without-claude', async ({ page }) => {
    await openEditor(page);
    await expectScreenshots(header(page), 'without-claude');
  });
});

test.describe('with the Anthropic account at its spend limit', () => {
  test.use({ anki: { scenario: 'claude-spend-limit' } });

  test('claude-spend-limit', async ({ page }) => {
    await typeWord(page, 'ספר');
    await pickEntry(page, 'book');
    await typeMeaning(page, 'book');
    await attachImages(page, 'Images', 'cat2-1024x676.jpg');
    await saveBar(page).getByRole('button', { name: 'Check only' }).click();
    await expect(header(page).getByText('reached its spend limit')).toBeVisible();
    await expectScreenshots(header(page), 'claude-spend-limit');
  });
});

test('editing', async ({ page }) => {
  await openNote(page, 'כלב');
  await expectScreenshots(header(page), 'editing');
});
