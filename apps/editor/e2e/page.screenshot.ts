import { expect } from '@playwright/test';
import {
  attachImages,
  fixtureMedia,
  openEditor,
  pickEntry,
  saveBar,
  section,
  typeMeaning,
  typeWord,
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
    await typeWord(page, 'ספר');
    await pickEntry(page, 'book');
    await typeMeaning(page, 'book');
    await page.getByRole('button', { name: 'Suggest with Claude' }).click();
    await expect(page.getByText('Suggested').first()).toBeVisible();
    await attachImages(page, 'Images', 'cat2-1024x676.jpg');
    const audio = section(page, 'Media').getByRole('group', { name: 'Audio' });
    await audio.locator('input[type=file]').setInputFiles(fixtureMedia('tone.mp3'));
    await expect
      .poll(() =>
        audio.locator('audio').evaluate((element: HTMLAudioElement) => element.readyState),
      )
      .toBeGreaterThan(0);
    await expect(saveBar(page).getByText('Still needed')).toHaveCount(0);
    await expectScreenshots(page, 'finished-card');
  });
});
