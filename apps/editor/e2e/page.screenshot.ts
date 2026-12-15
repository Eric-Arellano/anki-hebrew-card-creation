import { expect } from '@playwright/test';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('empty', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTitle('Connected to Anki')).toBeVisible();
  await expectScreenshots(page, 'empty');
});
