import { expect, type Page } from '@playwright/test';
import { choosePartOfSpeech, openNote, pickEntry, section, typeWord } from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('part-of-speech-help', async ({ page }) => {
  await typeWord(page, 'ספר');
  await page.getByText('Which part of speech?').click();
  await expectScreenshots(section(page, 'Part of speech'), 'part-of-speech-help');
});

test('noun', async ({ page }) => {
  await typeWord(page, 'ספר');
  await pickEntry(page, 'book');
  await expectScreenshots(grammar(page), 'noun');
});

test('noun-with-feminine', async ({ page }) => {
  await typeWord(page, 'חתול');
  await pickEntry(page, 'cat');
  await expectScreenshots(grammar(page), 'noun-with-feminine');
});

test('noun-only-plural', async ({ page }) => {
  await typeWord(page, 'מים');
  await pickEntry(page, /water/);
  await expectScreenshots(grammar(page), 'noun-only-plural');
});

test('irregular-plural', async ({ page }) => {
  await typeWord(page, 'עיר');
  await pickEntry(page, 'city');
  await expect(page.getByText('It may deserve a variant card.')).toBeVisible();
  await expectScreenshots(grammar(page), 'irregular-plural');
});

test('letters-differ', async ({ page }) => {
  await typeWord(page, 'ספר');
  await choosePartOfSpeech(page, 'Noun');
  await page.getByLabel('Hebrew word, with niqqud').fill('סֵפֶל');
  await page.getByLabel('Root, like').fill('sfr');
  await expect(page.getByText("doesn't have the same letters as")).toBeVisible();
  await expectScreenshots(grammar(page), 'letters-differ');
});

test('verb', async ({ page }) => {
  await typeWord(page, 'חיכה');
  await pickEntry(page, /^to wait/);
  await expectScreenshots(grammar(page), 'verb');
});

test('verb-with-two-infinitives', async ({ page }) => {
  await typeWord(page, 'חדר');
  await pickEntry(page, /^to penetrate/);
  await expectScreenshots(grammar(page), 'verb-with-two-infinitives');
});

test('verb-without-infinitive', async ({ page }) => {
  await typeWord(page, 'דובר');
  await pickEntry(page, 'to be spoken');
  await expectScreenshots(grammar(page), 'verb-without-infinitive');
});

test('adjective', async ({ page }) => {
  await typeWord(page, 'אחר');
  await pickEntry(page, /^other/);
  await expectScreenshots(grammar(page), 'adjective');
});

test('changes-to-a-note', async ({ page }) => {
  await openNote(page, 'כלב');
  await grammar(page).getByText('Feminine', { exact: true }).click();
  await page.getByLabel('Root, like').fill('כלב');
  await expect(grammar(page).getByText('Was “Masculine”')).toBeVisible();
  await expectScreenshots(grammar(page), 'changes-to-a-note');
});

test('wiktionary-has-choices', async ({ page }) => {
  // Wiktionary gives כנף a plural and a dual.
  await typeWord(page, 'כנף');
  await pickEntry(page, '(zootomy) wing');
  await expect(grammar(page).getByText('Wiktionary has').first()).toBeVisible();
  await expectScreenshots(grammar(page), 'wiktionary-has-choices');
});

function grammar(page: Page) {
  return section(page, 'Grammar');
}
