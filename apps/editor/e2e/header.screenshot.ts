import { expect } from '@playwright/test';
import { editorHeader, openEditor } from './lib/editor.ts';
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
