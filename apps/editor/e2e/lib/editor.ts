// What a learner does in the editor, so a spec reads as the clicks that reach its state.
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page } from '@playwright/test';

/** One of the editor's sections, by its heading. */
export function section(page: Page, title: string): Locator {
  return page.getByRole('region', { name: title, exact: true });
}

export function header(page: Page): Locator {
  return page.locator('main > header');
}

export function saveBar(page: Page): Locator {
  return page.getByRole('region', { name: 'Save', exact: true });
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

/** Picks the Wiktionary entry whose first definition is `definition`, or matches it. */
export async function pickEntry(page: Page, definition: string | RegExp): Promise<void> {
  await page
    .getByRole('region', { name: 'Dictionary' })
    .getByRole('button')
    .filter({ has: page.getByText(definition, { exact: true }) })
    .click();
  await expect(page.getByText(/^Filled in (the blanks )?from Wiktionary:$/)).toBeVisible();
  // A new card's pick searches the deck for the entry's title too.
  if (await page.getByRole('heading', { level: 1, name: 'New word' }).isVisible()) {
    await expectDeckSearched(page);
  }
}

/** Opens the note for `word` from the deck, as Edit beside it does. */
export async function openNote(page: Page, word: string): Promise<void> {
  await typeWord(page, word);
  await page
    .getByRole('region', { name: 'Already in the deck' })
    .getByRole('button')
    .filter({ hasText: 'Edit' })
    .first()
    .click();
  await expect(page.getByRole('heading', { level: 1, name: /^Editing / })).toBeVisible();
  await expectLookedUp(page);
}

export async function choosePartOfSpeech(page: Page, label: string): Promise<void> {
  await section(page, 'Part of speech').getByText(label, { exact: true }).click();
}

export async function typeMeaning(page: Page, meaning: string, index = 0): Promise<void> {
  const label = index === 0 ? 'English meaning' : `English meaning ${index + 1}`;
  await page.getByRole('textbox', { name: label, exact: true }).fill(meaning);
}

/** A picture or recording from `tests/fixtures/media/`, which are ours to publish. */
export function fixtureMedia(filename: string): string {
  return fileURLToPath(new URL(`../../../../tests/fixtures/media/${filename}`, import.meta.url));
}

/** Attaches `filenames` from `tests/fixtures/media/` with Choose files, in the `label` widget. */
export async function attachImages(page: Page, label: string, ...filenames: string[]) {
  const widget = page.getByRole('group', { name: label, exact: true });
  await widget.locator('input[type=file]').setInputFiles(filenames.map(fixtureMedia));
  const images = widget.getByRole('img');
  await expect(images).toHaveCount(filenames.length);
  // Loaded, so the capture never catches one half drawn.
  for (const image of await images.all()) {
    await expect(image).toHaveJSProperty('complete', true);
  }
}
