import { basename } from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';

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
  }
  // So nothing after the capture runs at another size unawares.
  await page.setViewportSize(WIDTHS.desktop);
}
