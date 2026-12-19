// The pictures the site's home page and the README show, written to `apps/docs/src/assets/showcase/`
// by `pnpm showcase`. They are crops chosen to explain, not to guard, so nothing compares them:
// rerun this when they would mislead, then reread each image's alt text against what it now shows.
//
// Everything is the sandbox's, like the gate: its notes, the Wiktionary fixture, Claude's recorded
// replies and the pictures of `tests/fixtures/media/`, which are ours to publish.
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page } from '@playwright/test';
import {
  attachImages,
  choosePartOfSpeech,
  openNoteFromDeck,
  pickWiktionaryEntry,
  plantKelevFaults,
  saveBar,
  sectionTitled,
  typeEnglishMeaning,
  typeLishmor,
  typeWordIntoNewCard,
} from './lib/editor.ts';
import { compress, fitWindowToPage } from './lib/screenshots.ts';
import { test } from './lib/test.ts';

const SHOWCASE = fileURLToPath(new URL('../../docs/src/assets/showcase/', import.meta.url));

// Narrower than the gate's desktop, so a section's text stays large beside the home page's.
const EDITOR = { width: 960, height: 800 };

test('hero', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חתול');
  await pickWiktionaryEntry(page, 'cat');
  await typeEnglishMeaning(page, 'cat');
  await page.getByRole('textbox', { name: 'English meaning', exact: true }).blur();
  // The top of the page as a learner first sees it, save bar and all.
  await page.setViewportSize({ width: 960, height: 1000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await save(page, 'hero');
});

test('editor-lookup', async ({ page }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await captureSection(sectionTitled(page, 'Word'), 'editor-lookup');
});

test('editor-noun-grammar', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חתול');
  await pickWiktionaryEntry(page, 'cat');
  await captureSection(sectionTitled(page, 'Grammar'), 'editor-noun-grammar');
});

test('editor-verb-grammar', async ({ page }) => {
  await typeWordIntoNewCard(page, 'חיכה');
  await pickWiktionaryEntry(page, /^to wait/);
  await captureSection(sectionTitled(page, 'Grammar'), 'editor-verb-grammar');
});

test('editor-duplicate', async ({ page }) => {
  // The starter deck holds כלב.
  await typeWordIntoNewCard(page, 'כלב');
  await expect(page.getByText('Already in your deck: edit it instead?')).toBeVisible();
  await captureSection(sectionTitled(page, 'Word'), 'editor-duplicate');
});

test('editor-edit-diff', async ({ page }) => {
  // The starter deck holds גדול, with a hint and examples, and no picture.
  await openNoteFromDeck(page, 'גדול');
  await page.getByText('No image for this word').click();
  const hints = sectionTitled(page, 'Hints and examples');
  await hints.getByLabel('Hint for remembering the Hebrew').fill('big in size, or important');
  await hints.getByLabel('Hint for reading the Hebrew').fill('בית גדול');
  await expect(saveBar(page).getByText('Will change:')).toBeVisible();
  await captureAboveSaveBar(hints, 'editor-edit-diff');
});

test.describe('with מכונית and אוטו, two words for “car”', () => {
  test.use({ anki: { scenario: 'same-meaning' } });

  test('editor-same-meaning-hint', async ({ page }) => {
    await typeWordIntoNewCard(page, 'רכב');
    await choosePartOfSpeech(page, 'Noun');
    await typeEnglishMeaning(page, 'car');
    const hints = sectionTitled(page, 'Hints and examples');
    await hints.getByLabel('Hint for remembering the Hebrew').fill('the formal word');
    await expect(hints.getByText('Make sure your hint tells your word apart from:')).toBeVisible();
    await captureSection(hints, 'editor-same-meaning-hint');
  });
});

test.describe('with recordings of ללכת and הלך in Downloads', () => {
  test.use({ anki: { scenario: 'forvo-lalechet' } });

  test('editor-media', async ({ page }) => {
    await typeWordIntoNewCard(page, 'ללכת');
    await choosePartOfSpeech(page, 'Verb');
    await page.getByLabel('Past for “he”, without niqqud').fill('הלך');
    const media = sectionTitled(page, 'Media');
    await attachImages(page, 'Images', 'two-people-walking.jpg');
    await expect(media.getByText('from Downloads')).toHaveCount(2);
    await captureSection(media, 'editor-media');
  });
});

test.describe('with Claude writing the meanings of לשמור', () => {
  test.use({ anki: { scenario: 'claude-verb-meanings-lishmor' } });

  test('editor-verb-meanings', async ({ page }) => {
    await typeLishmor(page);
    const meanings = sectionTitled(page, 'Meanings');
    await meanings.getByRole('button', { name: 'Suggest meanings with Claude' }).click();
    const claude = meanings.getByRole('group', { name: /^Claude's meanings of/ });
    await expect(claude).toBeVisible();
    for (const checkbox of await claude.getByRole('checkbox').all()) await checkbox.check();
    await expect(meanings.getByRole('textbox', { name: 'English meaning 2' })).toBeVisible();
    await captureSection(meanings, 'editor-verb-meanings');
  });
});

test.describe('with Claude finding faults in כלב', () => {
  test.use({ anki: { scenario: 'claude-check-kelev' } });

  test('editor-claude-check', async ({ page }) => {
    await plantKelevFaults(page);
    await saveBar(page).getByRole('button', { name: 'Check only' }).click();
    await expect(saveBar(page).getByText('Claude found these.')).toBeVisible();
    await captureSection(saveBar(page), 'editor-claude-check');
  });
});

test('card-reading', async ({ page, sandbox }) => {
  await captureCard(page, sandbox.url, 'card-reading', { word: 'כלב', cardType: 'Reading' });
});

test('card-production-noun', async ({ page, sandbox }) => {
  await captureCard(page, sandbox.url, 'card-production-noun', {
    word: 'כלב',
    cardType: 'Production',
    typed: 'כלב טוב',
  });
});

test('card-listening', async ({ page, sandbox }) => {
  await captureCard(page, sandbox.url, 'card-listening', { word: 'גדול', cardType: 'Listening' });
});

test('card-variant', async ({ page, sandbox }) => {
  await captureCard(page, sandbox.url, 'card-variant', { word: 'כלב', cardType: 'Variant 1' });
});

test('card-production-verb', async ({ page, sandbox }) => {
  await captureCard(page, sandbox.url, 'card-production-verb', {
    word: 'ללכת',
    cardType: 'Production',
    typed: 'ללכת הלך',
  });
});

// The starter deck holds neither ספר nor עיר, so each is added in the editor first, as a learner
// would.
test('card-reading-homograph', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'ספר');
  await pickWiktionaryEntry(page, 'book');
  await typeEnglishMeaning(page, 'book');
  await page.getByLabel('Hint for reading the Hebrew').fill('קראתי ספר');
  await addWithoutPicture(page);
  await captureCard(page, sandbox.url, 'card-reading-homograph', {
    word: 'ספר',
    cardType: 'Reading',
  });
});

test('card-production-feminine', async ({ page, sandbox }) => {
  await typeWordIntoNewCard(page, 'עיר');
  await pickWiktionaryEntry(page, 'city');
  await typeEnglishMeaning(page, 'city');
  await addWithoutPicture(page);
  await captureCard(page, sandbox.url, 'card-production-feminine', {
    word: 'עיר',
    cardType: 'Production',
    typed: 'עיר טובה',
  });
});

async function addWithoutPicture(page: Page) {
  await sectionTitled(page, 'Media').getByText('No image for this word').click();
  await saveBar(page).getByRole('button', { name: 'Add without check' }).click();
  await saveBar(page).getByRole('button', { name: 'Add to deck' }).click();
  await expect(saveBar(page).getByText('Added to the deck.')).toBeVisible();
}

async function captureSection(section: Locator, name: string) {
  await fitWindowToPage(section.page(), EDITOR);
  await save(section, name);
}

// The window from the top of `section` to the save bar, which sticks to the window's bottom edge,
// so a change and the save bar's summary of it show together.
async function captureAboveSaveBar(section: Locator, name: string) {
  const page = section.page();
  await page.setViewportSize(EDITOR);
  const [sectionBox, barBox] = await Promise.all([
    section.boundingBox(),
    saveBar(page).boundingBox(),
  ]);
  if (sectionBox === null || barBox === null) throw new Error(`${name}: nothing to capture`);
  const margin = 16;
  await page.setViewportSize({
    width: EDITOR.width,
    height: Math.ceil(sectionBox.height + barBox.height + 2 * margin),
  });
  await section.evaluate((element, margin) => {
    window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - margin);
  }, margin);
  await save(page, name);
}

type Card = {
  // The note's Word, which names it in the sandbox.
  word: string;
  cardType: string;
  // What the learner types into a Production card's box, which the back compares with Answer.
  typed?: string;
};

// The card's front and back side by side, each as the sandbox renders it at a phone's width.
async function captureCard(page: Page, sandboxUrl: string, name: string, card: Card) {
  // On the sandbox's own origin, so the page can measure each side's frame.
  await page.goto(cardUrl(sandboxUrl, card, 'front'));
  await page.setViewportSize({ width: 944, height: 800 });
  await page.setContent(`<!doctype html>
<style>
  body { margin: 0; background: #e5e5e5; }
  .pair { display: flex; gap: 16px; padding: 16px; align-items: flex-start; }
  figure { margin: 0; width: 448px; }
  figcaption { font: 600 13px system-ui, sans-serif; color: #555; margin: 0 0 6px 4px;
    text-transform: uppercase; letter-spacing: .05em; }
  iframe { display: block; width: 100%; border: 0; border-radius: 10px;
    box-shadow: 0 1px 3px rgba(0,0,0,.15); background: white; }
</style>
<div class="pair">
  <figure><figcaption>Front</figcaption><iframe src="${cardUrl(sandboxUrl, card, 'front')}"></iframe></figure>
  <figure><figcaption>Back</figcaption><iframe src="${cardUrl(sandboxUrl, card, 'back')}"></iframe></figure>
</div>`);
  for (const frame of await page.locator('iframe').all()) {
    const content = frame.contentFrame();
    await content.locator('#qa').waitFor();
    // The reviewer caps a picture at 95vh, which in a frame grown to fit its card grows with it, so
    // the cap here is fixed, and low enough that a picture doesn't dwarf the text around it.
    await content.locator('body').evaluate(async (body) => {
      const cap = document.createElement('style');
      cap.textContent = 'img { max-height: 220px !important; }';
      body.append(cap);
      // Every picture drawn before the frame is measured.
      await Promise.all(Array.from(document.images).map((image) => image.decode()));
    });
    await frame.evaluate((element: HTMLIFrameElement) => {
      const root = element.contentDocument?.documentElement;
      if (root) element.style.height = `${root.scrollHeight}px`;
    });
  }
  await save(page.locator('.pair'), name);
}

function cardUrl(sandboxUrl: string, card: Card, side: 'front' | 'back'): string {
  const query = new URLSearchParams({
    word: card.word,
    card: card.cardType,
    side,
    typed: card.typed ?? '',
  });
  return `${sandboxUrl}/sandbox/card?${query}`;
}

async function save(target: Page | Locator, name: string) {
  const file = `${SHOWCASE}${name}.png`;
  await target.screenshot({ path: file });
  await compress(file);
}
