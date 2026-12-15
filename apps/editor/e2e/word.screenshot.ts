import { expect, type Page } from '@playwright/test';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('dictionary-choices', async ({ page }) => {
  await typeWord(page, 'ספר');
  await expect(page.getByText('Pick one to start from Wiktionary.')).toBeVisible();
  await expect(page.getByText('Not in the deck yet.')).toBeVisible();
  await expectScreenshots(wordSection(page), 'dictionary-choices');
});

test('already-in-deck', async ({ page }) => {
  // The starter deck holds כלב.
  await typeWord(page, 'כלב');
  await expect(page.getByText('Already in your deck: edit it instead?')).toBeVisible();
  await expect(page.getByText('Pick one to start from Wiktionary.')).toBeVisible();
  await expectScreenshots(wordSection(page), 'already-in-deck');
});

async function typeWord(page: Page, word: string) {
  await page.goto('/');
  await page.getByLabel('Word, without niqqud').fill(word);
}

function wordSection(page: Page) {
  return page.getByRole('region', { name: 'Word', exact: true });
}
