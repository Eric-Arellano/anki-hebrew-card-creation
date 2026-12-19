import { expect, type Page } from '@playwright/test';
import {
  openNoteFromDeck,
  pickWiktionaryEntry,
  sectionTitled,
  typeEnglishMeaning,
  typeLishmor,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('several-meanings', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
  await meanings(page).getByRole('button', { name: '+ Another meaning' }).click();
  await typeEnglishMeaning(page, 'a writing', 1);
  await expectScreenshots(meanings(page), 'several-meanings');
});

test('wiktionary-meanings-checked', async ({ page }) => {
  await typeWordIntoNewCard(page, 'אמר');
  await pickWiktionaryEntry(page, 'to say, tell');
  await meanings(page).getByRole('checkbox', { name: 'to say, tell' }).check();
  await meanings(page).getByRole('checkbox', { name: 'to mean' }).check();
  await meanings(page).getByText('How many?').click();
  await expectScreenshots(meanings(page), 'wiktionary-meanings-checked');
});

test('verb', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await expect(meanings(page).getByText('Wiktionary lists')).toBeVisible();
  await expectScreenshots(meanings(page), 'verb');
});

test('preposition-help', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await meanings(page).getByText('Which preposition?').click();
  await expectScreenshots(meanings(page), 'preposition-help');
});

test('changes-to-a-note', async ({ page }) => {
  // The starter deck holds ללכת, with four meanings.
  await openNoteFromDeck(page, 'ללכת');
  await typeEnglishMeaning(page, 'to walk');
  await meanings(page).getByRole('button', { name: 'Remove English meaning 2' }).click();
  await expect(meanings(page).getByText('Was “to walk, go”')).toBeVisible();
  await expectScreenshots(meanings(page), 'changes-to-a-note');
});

test('edited-after-one-removed', async ({ page }) => {
  await openNoteFromDeck(page, 'ללכת');
  await meanings(page).getByRole('button', { name: 'Remove English meaning', exact: true }).click();
  await typeEnglishMeaning(page, 'to happen');
  await expect(meanings(page).getByText('Was “to happen, go on”')).toBeVisible();
  await expectScreenshots(meanings(page), 'edited-after-one-removed');
});

test('moved-in-a-note', async ({ page }) => {
  await openNoteFromDeck(page, 'ללכת');
  await meanings(page).getByRole('button', { name: 'Move English meaning 2 up' }).click();
  await expect(page.getByRole('textbox', { name: 'English meaning', exact: true })).toHaveValue(
    'to happen, go on',
  );
  await expectScreenshots(meanings(page), 'moved-in-a-note');
});

test.describe('with Claude off', () => {
  test.use({ claude: 'off' });

  test('verb-without-claude', async ({ page }) => {
    await typeWordIntoNewCard(page, 'חיכה');
    await pickWiktionaryEntry(page, /^to wait/);
    await expect(meanings(page).getByText('Wiktionary lists')).toBeVisible();
    await expectScreenshots(meanings(page), 'verb-without-claude');
  });
});

test.describe('with Claude splitting the meanings of לשמור', () => {
  test.use({ anki: { scenario: 'claude-verb-meanings-lishmor' } });

  test('claude-meanings', async ({ page }) => {
    await askAboutLishmor(page);
    await expectScreenshots(meanings(page), 'claude-meanings');
  });

  test('claude-meanings-used', async ({ page }) => {
    await askAboutLishmor(page);
    await meanings(page).getByRole('button', { name: 'Use these' }).click();
    await expect(meanings(page).getByText('Claude’s meanings are now in Meanings')).toBeVisible();
    await expectScreenshots(meanings(page), 'claude-meanings-used');
  });

  test('claude-meanings-outdated', async ({ page }) => {
    await askAboutLishmor(page);
    await typeEnglishMeaning(page, 'to keep');
    await expect(meanings(page).getByText('You changed the meanings since Claude')).toBeVisible();
    await expectScreenshots(meanings(page), 'claude-meanings-outdated');
  });
});

test.describe('with Anthropic refusing the API key', () => {
  test.use({ anki: { scenario: 'claude-key-refused' } });

  test('claude-meanings-failed', async ({ page }) => {
    await typeLishmor(page);
    await meanings(page).getByRole('button', { name: 'Choose prepositions with Claude' }).click();
    await expect(meanings(page).getByText("Claude couldn't choose prepositions")).toBeVisible();
    await expectScreenshots(meanings(page), 'claude-meanings-failed');
  });
});

async function askAboutLishmor(page: Page) {
  await typeLishmor(page);
  await meanings(page).getByRole('button', { name: 'Choose prepositions with Claude' }).click();
  await expect(page.getByRole('region', { name: 'Claude’s meanings' })).toBeVisible();
}

function meanings(page: Page) {
  return sectionTitled(page, 'Meanings');
}
