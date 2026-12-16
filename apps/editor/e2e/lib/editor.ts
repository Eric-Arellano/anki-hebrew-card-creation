// What a learner does in the editor, so a spec reads as the clicks that reach its state.
import { expect, type Locator, type Page } from '@playwright/test';

/** One of the editor's sections, by its heading. */
export function section(page: Page, title: string): Locator {
  return page.getByRole('region', { name: title, exact: true });
}

export function header(page: Page): Locator {
  return page.locator('main > header');
}

export async function openEditor(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTitle('Connected to Anki')).toBeVisible();
}

/** Types `word` into a new card, once the deck has been searched for it. */
export async function typeWord(page: Page, word: string): Promise<void> {
  await openEditor(page);
  await page.getByLabel('Hebrew word, without niqqud', { exact: true }).fill(word);
  await expectDeckSearched(page);
  await expectLookedUp(page);
}

// Wiktionary's answer, which replaces a line saying it is looking the word up.
async function expectLookedUp(page: Page): Promise<void> {
  await expect(page.getByRole('region', { name: 'Dictionary' })).not.toContainText('Looking up');
}

// The search's answer, which blanks while a new search waits for typing to pause.
async function expectDeckSearched(page: Page): Promise<void> {
  await expect(
    page
      .getByRole('region', { name: 'Already in the deck' })
      .getByText(/Not in the deck yet|in your deck|Same root/),
  ).toBeVisible();
}
