// The silent clip on the site's home page, written to `apps/docs/src/assets/showcase/` by
// `pnpm showcase`, with the still it shows before it plays. Like the pictures in `showcase.ts`,
// everything in it is the sandbox's.
//
// It lasts under 20 seconds, as the page says, and its captions say what is happening, since it has
// no sound. One section of the card helper shows at a time and fades into the next.
// *Rejected: scrolling from section to section, because most of the clip was then the page flying
// past. A GIF, because a visitor can't pause one, which WCAG 2.2.2 asks of anything that moves for
// over five seconds. MP4, because Playwright records only WebM, and converting it needs ffmpeg.*
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page } from '@playwright/test';
import { attachImages, openEditor, saveBar, sectionTitled } from './lib/editor.ts';
import { compress } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

const SHOWCASE = fileURLToPath(new URL('../../docs/src/assets/showcase/', import.meta.url));

// Zoomed rather than filmed at two device pixels to one, which the recorder ignores, so the text is
// sharp at the size the site shows it: `SIZE` over `ZOOM`.
const ZOOM = 1.5;
const SIZE = { width: 990, height: 840 };
const FRAMES_PER_SECOND = 25;
const CAPTION_HEIGHT = 84;

// Without Claude, as most learners run the card helper, so the save bar has one button.
test.use({ claude: 'off', viewport: SIZE });

test('make-a-card', async ({ page, sandbox }) => {
  await openEditor(page);
  await setStage(page);
  const word = section(page, 'Word');
  await show(page, 'Type a Hebrew word', word);

  await page.screencast.start({
    path: `${SHOWCASE}make-a-card.webm`,
    size: SIZE,
    fps: FRAMES_PER_SECOND,
  });
  // The cursor alone: an action's title is its locator, which only a developer can read.
  await page.screencast.showActions({ duration: 500, style: { title: 'display: none' } });

  await typeSlowly(page.getByLabel('Hebrew word, without niqqud', { exact: true }), 'חתול');
  const cat = sectionTitled(page, 'Dictionary')
    .getByRole('button')
    .filter({ has: page.getByText('cat', { exact: true }) });
  await expect(cat).toBeVisible();
  await show(page, 'Pick the word you mean', word);
  await page.waitForTimeout(500);
  await cat.click();

  await show(page, 'The card helper fills in the grammar', section(page, 'Grammar'));
  await page.waitForTimeout(2200);

  const mediaAndSave = [section(page, 'Media'), section(page, 'Save')];
  await show(page, 'Add a picture if you like', ...mediaAndSave);
  await page.waitForTimeout(500);
  await attachImages(page, 'Images', 'tabby-cat.jpg');
  await page.waitForTimeout(900);

  await show(page, 'Add the word to your deck', ...mediaAndSave);
  await saveBar(page).getByRole('button', { name: 'Add' }).click();
  await page.waitForTimeout(900);
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
  await page.waitForTimeout(400);

  const card = new URLSearchParams({ word: 'חתול', card: 'Production', typed: 'חתול טוב' });
  const front = await loadCard(page, `${sandbox.url}/sandbox/card?${card}&side=front`);
  const back = await loadCard(page, `${sandbox.url}/sandbox/card?${card}&side=back`);
  await show(page, 'Study the card in Anki', front);
  await typeSlowly(front.contentFrame().locator('#typeans'), 'חתול טוב');
  await page.waitForTimeout(300);
  await show(page, 'Study the card in Anki', back);
  await page.waitForTimeout(2200);

  await page.screencast.stop();
  const still = `${SHOWCASE}make-a-card-still.png`;
  await page.screenshot({ path: still });
  await compress(still);
});

/** Hides all of the card helper but what `show` puts on screen, under a caption. */
async function setStage(page: Page): Promise<void> {
  // Zooms `main` alone, since the recorder draws its cursor in the page, and a zoomed page moves it.
  await page.addStyleTag({
    content: `
      html { overflow: hidden; }
      main { zoom: ${ZOOM}; padding: ${CAPTION_HEIGHT / ZOOM + 24}px 16px 0 !important; }
      main > * { display: none !important; }
      main > .on-stage { display: block !important; margin: 0; }
      main > .on-stage[aria-label="Save"] { position: fixed !important; inset: auto 16px 0; }
      main > iframe.on-stage {
        position: fixed !important; inset: ${CAPTION_HEIGHT / ZOOM}px 0 0; border: 0;
        width: 100%; height: ${(SIZE.height - CAPTION_HEIGHT) / ZOOM}px; background: white;
      }
      #caption {
        position: fixed; inset: 0 0 auto; z-index: 100; height: ${CAPTION_HEIGHT}px;
        display: grid; place-items: center; background: #0069a8; color: white;
        font: 600 33px 'Noto Sans', sans-serif;
      }
      ::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) {
        animation-duration: 300ms;
      }`,
  });
  await page.evaluate(() => {
    const caption = document.createElement('div');
    caption.id = 'caption';
    document.body.append(caption);
  });
}

/** A section by its title, even while the stage hides it. */
function section(page: Page, title: string): Locator {
  return page.getByRole('region', { name: title, exact: true, includeHidden: true });
}

/** Fades to `targets`, parts of `main`, alone on screen under `caption`. */
async function show(page: Page, caption: string, ...targets: Locator[]) {
  const shown = await Promise.all(targets.map((target) => target.elementHandle()));
  await page.evaluate(
    ({ caption, shown }) =>
      document.startViewTransition(() => {
        for (const part of document.querySelectorAll('main > *')) {
          part.classList.toggle('on-stage', shown.includes(part as HTMLElement));
        }
        const line = document.querySelector('#caption');
        if (line) line.textContent = caption;
      }).finished,
    { caption, shown },
  );
}

/** A card in a frame of its own, hidden until it is shown, so nothing is seen loading. */
async function loadCard(page: Page, url: string): Promise<Locator> {
  await page.evaluate(
    (src) =>
      new Promise((resolve) => {
        const frame = document.createElement('iframe');
        frame.src = src;
        frame.addEventListener('load', resolve, { once: true });
        document.querySelector('main')?.append(frame);
      }),
    url,
  );
  return page.locator(`iframe[src="${url}"]`);
}

async function typeSlowly(box: Locator, text: string) {
  await box.pressSequentially(text, { delay: 150 });
}
