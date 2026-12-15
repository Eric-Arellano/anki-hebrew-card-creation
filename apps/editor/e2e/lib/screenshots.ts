import { execFile } from 'node:child_process';
import { rename, rm, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { promisify } from 'node:util';
import { expect, type Locator, type Page, test } from '@playwright/test';

const run = promisify(execFile);

// Mobile guards a narrow Anki window or browser tab, not a phone: AnkiMobile runs no add-ons. The
// layout changes only at Tailwind's `sm:`, 640px, so no width between adds a layout.
export const WIDTHS = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
} as const;

/** Compares `target` with its committed image at each width, as
 * `__screenshots__/<spec>/<name>.png` and `__screenshots__/<spec>/mobile/<name>.png`.
 *
 * Capture a section rather than the page wherever a state concerns one: a page's image changes
 * whenever anything above the state grows, and then every image in a PR changes with it. */
export async function expectScreenshots(target: Page | Locator, name: string): Promise<void> {
  // A locator has `page()`, and a page has not.
  const page = 'page' in target ? target.page() : target;
  const spec = basename(test.info().file, '.screenshot.ts');
  for (const [label, viewport] of Object.entries(WIDTHS)) {
    await page.setViewportSize(viewport);
    const path = label === 'desktop' ? [spec, `${name}.png`] : [spec, label, `${name}.png`];
    // Without `kind: 'screenshot'`, whose form flattens the folders into the name. The path is the
    // same, as long as the config gives screenshots no template of their own.
    const file = test.info().snapshotPath(...path);
    const before = await modified(file);
    if ('page' in target) {
      await expect.soft(target).toHaveScreenshot(path);
    } else {
      // A window as tall as the page, rather than a full-page capture, which leaves the sticky
      // save bar where the window's bottom edge was, over the middle of the page.
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({
        width: viewport.width,
        height: Math.max(height, viewport.height),
      });
      await expect.soft(page).toHaveScreenshot(path);
    }
    if ((await modified(file)) !== before) await compress(file);
  }
  // So nothing after the capture runs at another size unawares.
  await page.setViewportSize(WIDTHS.desktop);
}

async function modified(file: string): Promise<number | undefined> {
  return (await stat(file).catch(() => undefined))?.mtimeMs;
}

/** Shrinks an image this run wrote, losslessly, since the comparison is of decoded pixels.
 *
 * Only what a run wrote, in the worker that wrote it, so a run that writes nothing pays nothing.
 * `--opt 4`, since on these images `max` took three times as long to save no more. Written beside
 * the image and renamed over it, so a concurrent run never reads half an image. */
async function compress(file: string): Promise<void> {
  const compressed = `${file}.${process.pid}.tmp`;
  try {
    await run('oxipng', ['--quiet', '--opt', '4', '--strip', 'safe', '--out', compressed, file]);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    // Deleted, so the next run writes it again rather than an uncompressed image landing in git.
    await rm(file);
    throw new Error('Writing a screenshot needs oxipng, to compress it: brew install oxipng');
  }
  await rename(compressed, file);
}
