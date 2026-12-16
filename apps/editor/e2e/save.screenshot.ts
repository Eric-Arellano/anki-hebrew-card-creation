import { expect, type Page } from '@playwright/test';
import {
  attachImages,
  choosePartOfSpeech,
  openNoteFromDeck,
  pickWiktionaryEntry,
  saveBar,
  typeEnglishMeaning,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('still-needed', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
  await expect(saveBar(page).getByText('Still needed: image')).toBeVisible();
  await expectScreenshots(saveBar(page), 'still-needed');
});

test('ready', async ({ page }) => {
  await finishSefer(page);
  await expectScreenshots(saveBar(page), 'ready');
});

test('review', async ({ page }) => {
  await finishSefer(page);
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await expect(saveBar(page).getByText('Ready to add.')).toBeVisible();
  await expectScreenshots(saveBar(page), 'review');
});

test('added', async ({ page }) => {
  await finishSefer(page);
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
  await expectScreenshots(saveBar(page), 'added');
});

test('duplicate', async ({ page }) => {
  // The starter deck holds כלב already.
  await typeWordIntoNewCard(page, 'כלב');
  await pickWiktionaryEntry(page, /^dog \(the species/);
  await typeEnglishMeaning(page, 'dog');
  await attachImages(page, 'Images', 'image-48258e0538aecfb7c668bfea2657cf398428fd72.jpg');
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByRole('button', { name: 'Add anyway' })).toBeVisible();
  await expectScreenshots(saveBar(page), 'duplicate');
});

test('no-changes', async ({ page }) => {
  await openKelev(page);
  await expect(saveBar(page).getByText('No changes to save.')).toBeVisible();
  await expectScreenshots(saveBar(page), 'no-changes');
});

test('will-change', async ({ page }) => {
  await openKelev(page);
  await typeEnglishMeaning(page, 'dog, hound');
  await expect(saveBar(page).getByText('Will change: Meanings')).toBeVisible();
  await expectScreenshots(saveBar(page), 'will-change');
});

test('review-changes', async ({ page }) => {
  await openKelev(page);
  await typeEnglishMeaning(page, 'dog, hound');
  await saveBar(page).getByRole('button', { name: 'Save without check' }).click();
  await expect(saveBar(page).getByText('Saving changes these fields in Anki:')).toBeVisible();
  await expectScreenshots(saveBar(page), 'review-changes');
});

test('saved', async ({ page }) => {
  await openKelev(page);
  await typeEnglishMeaning(page, 'dog, hound');
  await saveBar(page).getByRole('button', { name: 'Save without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Save changes' }).click();
  await expect(saveBar(page).getByText('Saved to Anki.')).toBeVisible();
  await expectScreenshots(saveBar(page), 'saved');
});

test('changed-in-anki', async ({ page, context }) => {
  // The same note saved from another tab since this one loaded it.
  const other = await context.newPage();
  await openKelev(other);
  await openKelev(page);
  await saveMeaning(other, 'dog, hound');
  await saveMeaning(page, 'dog, canine');
  await expect(saveBar(page).getByRole('button', { name: 'Load again' })).toBeVisible();
  await expectScreenshots(saveBar(page), 'changed-in-anki');
});

test.describe('with Claude off', () => {
  test.use({ claude: 'off' });

  test('ready-without-claude', async ({ page }) => {
    await finishSefer(page);
    await expectScreenshots(saveBar(page), 'ready-without-claude');
  });
});

test.describe('with Claude finding faults in כלב', () => {
  test.use({ anki: { scenario: 'claude-check-kelev' } });

  test('claude-findings', async ({ page }) => {
    await checkKelev(page);
    await saveBar(page).getByRole('button', { name: 'Check only' }).click();
    await expect(saveBar(page).getByText('Claude found these.')).toBeVisible();
    await expectScreenshots(saveBar(page), 'claude-findings');
  });

  test('review-changes-with-claude-findings', async ({ page }) => {
    await checkKelev(page);
    await saveBar(page).getByRole('button', { name: 'Check and save' }).click();
    await expect(saveBar(page).getByText('Claude found these.')).toBeVisible();
    await expectScreenshots(saveBar(page), 'review-changes-with-claude-findings');
  });

  test('claude-check-outdated', async ({ page }) => {
    await checkKelev(page);
    await saveBar(page).getByRole('button', { name: 'Check and save' }).click();
    await expect(saveBar(page).getByText('Claude found these.')).toBeVisible();
    await typeEnglishMeaning(page, 'dog, hound');
    await expect(
      saveBar(page).getByText('You changed this word after Claude checked it.'),
    ).toBeVisible();
    await expectScreenshots(saveBar(page), 'claude-check-outdated');
  });
});

test.describe('with Anthropic refusing the API key', () => {
  test.use({ anki: { scenario: 'claude-key-refused' } });

  test('claude-check-failed', async ({ page }) => {
    await finishSefer(page);
    await saveBar(page).getByRole('button', { name: 'Check and add' }).click();
    await expect(saveBar(page).getByText("Claude couldn't check this word")).toBeVisible();
    await expectScreenshots(saveBar(page), 'claude-check-failed');
  });
});

test.describe('with the Anthropic account at its spend limit', () => {
  test.use({ anki: { scenario: 'claude-spend-limit' } });

  test('claude-check-spend-limit', async ({ page }) => {
    await finishSefer(page);
    await saveBar(page).getByRole('button', { name: 'Check and add' }).click();
    await expect(saveBar(page).getByText("Claude couldn't check this word")).toBeVisible();
    await expectScreenshots(saveBar(page), 'claude-check-spend-limit');
  });
});

test.describe('with the Hebrew note type renamed in Anki', () => {
  test.use({ anki: { scenario: 'renamed-note-type' } });

  // The header says why, once, and the buttons carry it as their title.
  test('blocked-by-anki', async ({ page }) => {
    await finishSefer(page);
    await expect(saveBar(page).getByRole('button', { name: 'Check and add' })).toBeDisabled();
    await expectScreenshots(saveBar(page), 'blocked-by-anki');
  });
});

/** A new card for סֵפֶר with every starred input filled. */
async function finishSefer(page: Page) {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
  await attachImages(page, 'Images', 'cat2-1024x676.jpg');
  await expect(saveBar(page).getByText('Still needed')).toHaveCount(0);
}

// The starter deck's כלב, which has no picture, so nothing is still needed.
async function openKelev(page: Page) {
  await openNoteFromDeck(page, 'כלב');
  await page.getByText('No image for this word').click();
}

// The fixture's כלב, with the faults the recorded check found planted in it, as they were when it
// was recorded. Claude's findings show only for a field that holds text. The fixture predates the
// part of speech, which a check needs.
async function checkKelev(page: Page) {
  await openNoteFromDeck(page, 'כלב');
  await choosePartOfSpeech(page, 'Noun');
  await page.getByLabel('Hint for remembering the Hebrew').fill('a כלב, the animal that barks');
  await page.getByLabel('Example 1 in Hebrew').fill('הכלב שלי גדולה ונחמדה.');
  await page.getByLabel('Example 1 in English').fill('My dog is big and nice.');
  await page.getByRole('textbox', { name: 'Notes', exact: true }).fill('כלב is feminine.');
}

async function saveMeaning(page: Page, meaning: string) {
  await typeEnglishMeaning(page, meaning);
  await saveBar(page).getByRole('button', { name: 'Save without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Save changes' }).click();
}
