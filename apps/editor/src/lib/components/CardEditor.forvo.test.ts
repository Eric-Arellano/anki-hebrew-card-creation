// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { ForvoDownload, ForvoDownloads, ForvoListing } from '#lib/api/forvo.ts';
import {
  addToDeck,
  choosePreposition,
  fillDag,
  fillInputs,
  fillVerb,
  input,
  mediaRequests,
  renderConnectedEditor,
  skipImage,
  typeInto,
  wholeText,
} from './CardEditor.harness.ts';

const DAG = 'pronunciation_he_דג.mp3';
const DAG_AGAIN = 'pronunciation_he_דג (1).mp3';
const dag: ForvoDownload = { filename: DAG, storeAs: DAG };
const dagAgain: ForvoDownload = { filename: DAG_AGAIN, storeAs: DAG };

const SEFER = 'pronunciation_he_ספר.mp3';

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:recording');
  URL.revokeObjectURL = vi.fn();
});

/** Downloads that hold `downloads` for דג, and nothing for any other word. */
function downloadsOfDag(downloads: () => ForvoDownload[]) {
  return (word: string): ForvoListing => ({
    kind: 'found',
    downloads: word === 'דג' ? downloads() : [],
  });
}

function audioWidget(name: 'Audio' | 'Infinitive audio' = 'Audio') {
  return within(screen.getByRole('group', { name }));
}

async function attachedName(name?: 'Infinitive audio') {
  return (await audioWidget(name).findByLabelText('Recording')).nextElementSibling?.textContent;
}

describe('CardEditor', () => {
  describe('finding a Forvo download', () => {
    describe('when one matches the word', () => {
      test('attaches it, and adds it under its own name', async () => {
        const requests = await renderConnectedEditor({
          forvoDownloads: downloadsOfDag(() => [dag]),
        });
        await fillDag();
        await skipImage();
        expect(await attachedName()).toBe(DAG);
        expect(audioWidget().getByText('from Downloads')).toBeTruthy();

        expect(await addToDeck(requests)).toMatchObject({ fields: { Audio: `[sound:${DAG}]` } });
        expect(mediaRequests(requests)).toEqual([
          {
            method: 'POST',
            path: '/api/anki/media',
            body: { filename: DAG, data: btoa('mp3 bytes') },
          },
        ]);
      });

      test("drops the browser's suffix from the name", async () => {
        await renderConnectedEditor({ forvoDownloads: downloadsOfDag(() => [dagAgain]) });
        await fillDag();
        expect(await attachedName()).toBe(DAG);
      });
    });

    describe('when several match', () => {
      test('offers each, and attaches the one picked', async () => {
        await renderConnectedEditor({ forvoDownloads: downloadsOfDag(() => [dagAgain, dag]) });
        await fillDag();
        await fireEvent.click(
          await audioWidget().findByRole('button', { name: `Attach ${DAG_AGAIN}` }),
        );
        expect(await attachedName()).toBe(DAG);
        expect(audioWidget().queryByRole('list', { name: 'Found in Downloads' })).toBeNull();
      });
    });

    describe('when the learner comes back to several choices', () => {
      test('leaves each player as it was, so one that is playing keeps playing', async () => {
        const requests = await renderConnectedEditor({
          forvoDownloads: downloadsOfDag(() => [{ ...dagAgain }, { ...dag }]),
        });
        function countUnder(path: string) {
          return requests.filter((request) => request.path.startsWith(path)).length;
        }
        await fillDag();
        const list = await audioWidget().findByRole('list', { name: 'Found in Downloads' });
        const players = [...list.querySelectorAll('audio')];
        await vi.waitFor(() =>
          expect(players.map((player) => player.getAttribute('src'))).toEqual([
            'blob:recording',
            'blob:recording',
          ]),
        );
        const looksBefore = countUnder('/api/forvo/downloads?');

        await fireEvent.focus(window);
        await vi.waitFor(() =>
          expect(countUnder('/api/forvo/downloads?')).toBeGreaterThan(looksBefore),
        );
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(countUnder('/api/forvo/downloads/file')).toBe(2);
        expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      });
    });

    describe('when the word has several readings', () => {
      // Three of the fixture dictionary's readings of ספר: “book”, “barber” and “to count”.
      function oneForSefer(word: string): ForvoDownloads {
        return word === 'ספר'
          ? {
              kind: 'found',
              downloads: [{ filename: SEFER, storeAs: SEFER }],
              readings: ['סֵפֶר', 'סַפָּר', 'סָפַר'],
            }
          : { kind: 'found', downloads: [], readings: [] };
      }

      test('offers a lone download, and says which reading to listen for', async () => {
        await renderConnectedEditor({ forvoDownloads: oneForSefer });
        await fillInputs({ word: 'ספר', pointed: 'סֵפֶר', gloss: 'book' });

        expect(
          await audioWidget().findByText(
            wholeText(
              'Without niqqud, ספר could also be סַפָּר or סָפַר. Check that a recording says סֵפֶר before you attach it.',
            ),
          ),
        ).toBeTruthy();
        expect(audioWidget().getByRole('button', { name: `Attach ${SEFER}` })).toBeTruthy();
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();
      });

      test('lists every reading before the niqqud is typed', async () => {
        await renderConnectedEditor({ forvoDownloads: oneForSefer });
        await typeInto(input('Hebrew word, without niqqud'), 'ספר');

        expect(
          await audioWidget().findByText(
            wholeText(
              'Without niqqud, ספר could be סֵפֶר, סַפָּר, or סָפַר. Check which one a recording says before you attach it.',
            ),
          ),
        ).toBeTruthy();
      });

      test('says nothing once a recording is attached', async () => {
        await renderConnectedEditor({ forvoDownloads: oneForSefer });
        await fillInputs({ word: 'ספר', pointed: 'סֵפֶר', gloss: 'book' });
        await fireEvent.click(
          await audioWidget().findByRole('button', { name: `Attach ${SEFER}` }),
        );

        expect(await attachedName()).toBe(SEFER);
        expect(audioWidget().queryByText(/Without niqqud/)).toBeNull();
      });
    });

    describe("for a verb's infinitive and past", () => {
      test('attaches each to its own box, and adds them in order', async () => {
        const lalechet = 'pronunciation_he_ללכת.mp3';
        const halach = 'pronunciation_he_הלך.mp3';
        const requests = await renderConnectedEditor({
          forvoDownloads: (word) => ({
            kind: 'found',
            downloads: [lalechet, halach]
              .filter((filename) => filename.includes(word))
              .map((filename) => ({ filename, storeAs: filename })),
          }),
        });
        await fillInputs({ word: 'ללכת', pointed: 'לָלֶכֶת', gloss: 'to go' });
        await fillVerb("pa'al", '', 'הלך');
        await choosePreposition('to go', 'None');
        await skipImage();
        expect(await attachedName('Infinitive audio')).toBe(lalechet);
        const pastBox = within(screen.getByRole('group', { name: 'Past audio' }));
        expect((await pastBox.findByLabelText('Recording')).nextElementSibling?.textContent).toBe(
          halach,
        );

        expect(await addToDeck(requests)).toMatchObject({
          fields: { Audio: `[sound:${lalechet}][sound:${halach}]` },
        });
      });
    });

    describe('when the download arrives after the word', () => {
      test('finds it once the tab regains focus', async () => {
        let downloaded: ForvoDownload[] = [];
        await renderConnectedEditor({ forvoDownloads: downloadsOfDag(() => downloaded) });
        await fillDag();
        await new Promise((resolve) => setTimeout(resolve, 400));
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();

        downloaded = [dag];
        await fireEvent.focus(window);
        expect(await attachedName()).toBe(DAG);
      });
    });

    describe('when the word changes', () => {
      test('drops the audio found for the old word', async () => {
        await renderConnectedEditor({ forvoDownloads: downloadsOfDag(() => [dag]) });
        await fillDag();
        expect(await attachedName()).toBe(DAG);

        await typeInto(input('Hebrew word, without niqqud'), 'דגל');
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();
      });

      test('keeps audio the human attached', async () => {
        await renderConnectedEditor();
        await fillDag();
        const mp3 = new File(['mp3'], 'mine.mp3', { type: 'audio/mpeg' });
        await fireEvent.drop(document.body, {
          dataTransfer: { items: [], types: ['Files'], files: [mp3] },
        });
        await typeInto(input('Hebrew word, without niqqud'), 'דגל');
        expect(await attachedName()).toBe('mine.mp3');
      });
    });

    describe('when the human removes the found audio', () => {
      test('offers it instead of attaching it again', async () => {
        await renderConnectedEditor({ forvoDownloads: downloadsOfDag(() => [dag]) });
        await fillDag();
        await attachedName();
        await fireEvent.click(audioWidget().getByRole('button', { name: 'Remove audio' }));

        expect(await audioWidget().findByRole('button', { name: `Attach ${DAG}` })).toBeTruthy();
        expect(audioWidget().queryByLabelText('Recording')).toBeNull();
      });
    });

    describe('when Downloads is unreadable', () => {
      test('says why', async () => {
        await renderConnectedEditor({
          forvoDownloads: () => ({ kind: 'unreadable', message: 'No access.' }),
        });
        await fillDag();
        expect(
          await audioWidget().findByText("Couldn't look in Downloads: No access."),
        ).toBeTruthy();
      });
    });
  });
});
