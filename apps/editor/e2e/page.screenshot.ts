import { openEditor } from './lib/editor.ts';
import { expectScreenshots } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

test('empty', async ({ page }) => {
  await openEditor(page);
  await expectScreenshots(page, 'empty');
});
