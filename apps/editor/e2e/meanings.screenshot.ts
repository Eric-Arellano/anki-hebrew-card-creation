import { expect, type Page } from '@playwright/test';
import {
  choosePartOfSpeech,
  openNote,
  pickEntry,
  section,
  typeMeaning,
  typeWord,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('several-meanings', async ({ page }) => {
  await typeWord(page, 'ספר');
  await pickEntry(page, 'book');
  await typeMeaning(page, 'book');
  await meanings(page).getByRole('button', { name: '+ Another meaning' }).click();
  await typeMeaning(page, 'a writing', 1);
  await expectScreenshots(meanings(page), 'several-meanings');
});

test('verb', async ({ page }) => {
  await typeWord(page, 'חיכה');
  await pickEntry(page, /^to wait/);
  await expect(meanings(page).getByText('Wiktionary lists')).toBeVisible();
  await expectScreenshots(meanings(page), 'verb');
});

test('preposition-help', async ({ page }) => {
  await typeWord(page, 'חיכה');
  await pickEntry(page, /^to wait/);
  await meanings(page).getByText('Which preposition?').click();
  await expectScreenshots(meanings(page), 'preposition-help');
});

test('changes-to-a-note', async ({ page }) => {
  // The starter deck holds ללכת, with four meanings.
  await openNote(page, 'ללכת');
  await typeMeaning(page, 'to walk');
  await meanings(page).getByRole('button', { name: 'Remove English meaning 4' }).click();
  await expect(meanings(page).getByText('Was “to walk, go”')).toBeVisible();
  await expectScreenshots(meanings(page), 'changes-to-a-note');
});

test.describe('with Claude off', () => {
  test.use({ claude: 'off' });

  test('verb-without-claude', async ({ page }) => {
    await typeWord(page, 'חיכה');
    await pickEntry(page, /^to wait/);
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
    await typeMeaning(page, 'to keep');
    await expect(meanings(page).getByText('You changed the meanings since Claude')).toBeVisible();
    await expectScreenshots(meanings(page), 'claude-meanings-outdated');
  });
});

// Asked as the recorded reply was: לִשְׁמֹר, with the line “to keep, guard”.
async function typeLishmor(page: Page) {
  await typeWord(page, 'לשמור');
  await choosePartOfSpeech(page, 'Verb');
  await page.getByLabel('Infinitive, with niqqud').fill('לִשְׁמֹר');
  await typeMeaning(page, 'to keep, guard');
}

async function askAboutLishmor(page: Page) {
  await typeLishmor(page);
  await meanings(page).getByRole('button', { name: 'Suggest meanings with Claude' }).click();
  await expect(page.getByRole('region', { name: 'Claude’s meanings' })).toBeVisible();
}

function meanings(page: Page) {
  return section(page, 'Meanings');
}
