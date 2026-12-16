// What a learner does in the editor, so a spec reads as the clicks that reach its state.
import { expect, type Locator, type Page } from '@playwright/test';

export function sectionTitled(page: Page, title: string): Locator {
  return page.getByRole('region', { name: title, exact: true });
}

export function editorHeader(page: Page): Locator {
  return page.locator('main > header');
}

export async function openEditor(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTitle('Connected to Anki')).toBeVisible();
}

export async function typeWordIntoNewCard(page: Page, word: string): Promise<void> {
  await openEditor(page);
  await page.getByLabel('Hebrew word, without niqqud', { exact: true }).fill(word);
  await waitForDeckSearch(page);
  await waitForWiktionaryLookup(page);
}

// The answer replaces a line saying Wiktionary is looking the word up.
async function waitForWiktionaryLookup(page: Page): Promise<void> {
  await expect(page.getByRole('region', { name: 'Dictionary' })).not.toContainText('Looking up');
}

// The answer blanks while a new search waits for typing to pause.
async function waitForDeckSearch(page: Page): Promise<void> {
  await expect(
    page
      .getByRole('region', { name: 'Already in the deck' })
      .getByText(/Not in the deck yet|in your deck|Same root/),
  ).toBeVisible();
}
