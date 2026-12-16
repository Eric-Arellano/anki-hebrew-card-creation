import { expect, type Page } from '@playwright/test';
import { sectionTitled, typeWordIntoNewCard } from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('dictionary-choices', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await expect(page.getByText('Pick one to start from Wiktionary.')).toBeVisible();
  await expect(page.getByText('Not in the deck yet.')).toBeVisible();
  await expectScreenshots(wordSection(page), 'dictionary-choices');
});

test('already-in-deck', async ({ page }) => {
  // The starter deck holds כלב.
  await typeWordIntoNewCard(page, 'כלב');
  await expect(page.getByText('Already in your deck: edit it instead?')).toBeVisible();
  await expect(page.getByText('Pick one to start from Wiktionary.')).toBeVisible();
  await expectScreenshots(wordSection(page), 'already-in-deck');
});

function wordSection(page: Page) {
  return sectionTitled(page, 'Word');
}
