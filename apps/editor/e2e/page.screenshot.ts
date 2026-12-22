import { expect } from '@playwright/test';
import {
  attachImages,
  fixtureMediaPath,
  openEditor,
  pickWiktionaryEntry,
  saveBar,
  sectionTitled,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('empty', async ({ page }) => {
  await openEditor(page);
  await expectScreenshots(page, 'empty');
});

test.describe('with Claude suggesting for סֵפֶר', () => {
  test.use({ anki: { scenario: 'claude-suggest-sefer' } });

  test('finished-card', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ספר');
    await pickWiktionaryEntry(page, 'book');
    await sectionTitled(page, 'Meanings').getByRole('checkbox', { name: 'book' }).check();
    await page.getByRole('button', { name: 'Suggest with Claude' }).click();
    await expect(page.getByText('Suggested').first()).toBeVisible();
    await attachImages(page, 'Images', 'tabby-cat.jpg');
    const audio = sectionTitled(page, 'Media').getByRole('group', { name: 'Audio' });
    await audio.locator('input[type=file]').setInputFiles(fixtureMediaPath('tone.mp3'));
    await expect
      .poll(() =>
        audio.locator('audio').evaluate((element: HTMLAudioElement) => element.readyState),
      )
      .toBeGreaterThan(0);
    await expect(saveBar(page).getByText('Still needed')).toHaveCount(0);
    await expectScreenshots(page, 'finished-card');
  });
});
