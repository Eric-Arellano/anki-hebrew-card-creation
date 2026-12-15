import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { WIDTHS } from './e2e/lib/screenshots.ts';
import { BROWSER_ARGS } from './e2e/setup/browser-container.ts';

// Read again in each worker, which inherits this from the run's own process.
process.env.SCREENSHOTS_RUN ??= String(process.pid);

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.screenshot.ts',
  globalSetup: './e2e/setup/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  // A run's own folder, since Playwright empties it as a run starts, and another run in this
  // worktree may still be writing its diffs there. CI uploads it from a fixed place.
  outputDir: process.env.CI
    ? 'test-results'
    : join(tmpdir(), 'anki-hebrew-screenshots', process.env.SCREENSHOTS_RUN),

  // One file per image, with no platform in its name, so an image taken by any other browser
  // fails against it rather than landing beside it.
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
  // Locally a new image is written on its first run. In CI a missing one fails: a spec was added
  // without its image.
  updateSnapshots: process.env.CI ? 'none' : 'missing',
  expect: {
    toHaveScreenshot: {
      // Exact, since any tolerance lets a real change pass and the image drift from what the
      // editor renders. `threshold` is how far a pixel may differ, `maxDiffPixels` how many may.
      threshold: 0,
      maxDiffPixels: 0,
    },
  },

  use: {
    // Passed to the container's browser server, which starts each browser with them.
    launchOptions: { args: BROWSER_ARGS },
    viewport: WIDTHS.desktop,
    // 1:1, since a device's scale changes the raster, not the layout.
    deviceScaleFactor: 1,
    locale: 'en-US',
    timezoneId: 'UTC',
  },
});
