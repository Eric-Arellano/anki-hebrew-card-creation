// @vitest-environment jsdom
import { closedAnkiMessage } from '@anki-hebrew/anki/testing/fake-anki.ts';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { describe, expect, test, vi } from 'vitest';
import { FIELD_HELP, GROUP_HELP } from '#lib/field-help.ts';
import { loadedNote } from '#tests/real-notes.ts';
import {
  addToDeck,
  addVariant,
  chooseNoun,
  choosePartOfSpeech,
  choosePreposition,
  exampleRows,
  fillDag,
  fillInputs,
  fillVerb,
  input,
  kelevNote,
  noteField,
  renderConnectedEditor,
  skipImage,
  stubServer,
  typeExample,
  typeInto,
} from './CardEditor.harness.ts';
import CardEditor from './CardEditor.svelte';

function imagesBox() {
  return screen.getByRole('group', { name: 'Images' });
}

function imageSearches() {
  return within(imagesBox())
    .getAllByRole('link')
    .map((link) => [link.textContent?.trim(), link.getAttribute('href')]);
}

describe('CardEditor', () => {
  describe('two meanings', () => {
    test('send numbered meanings, and each has its own image search', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
      await typeInto(input('English meaning 2'), 'Pisces');

      expect(imageSearches()).toEqual([
        ['fish', 'https://www.google.com/search?udm=2&q=fish'],
        ['Pisces', 'https://www.google.com/search?udm=2&q=Pisces'],
        ['דג', `https://www.google.com/search?udm=2&q=${encodeURIComponent('דג')}`],
      ]);
      await skipImage();
      expect(await addToDeck(requests)).toMatchObject({
        fields: { Meanings: '1. fish<br>2. Pisces' },
      });
    });

    describe('after removing the first', () => {
      test('keep the second', async () => {
        await renderConnectedEditor();
        await fillDag();
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'Pisces');
        await fireEvent.click(screen.getByRole('button', { name: 'Remove English meaning' }));
        expect(input('English meaning').value).toBe('Pisces');
        expect(screen.queryByLabelText('English meaning 2')).toBeNull();
      });
    });

    describe('when only one is left', () => {
      test('clear it rather than remove it, once there is something to clear', async () => {
        await renderConnectedEditor();
        function clear() {
          return screen.getByRole('button', { name: 'Clear English meaning' }) as HTMLButtonElement;
        }
        expect(clear().disabled).toBe(true);
        await typeInto(input('English meaning'), 'fish');
        await fireEvent.click(clear());
        expect(input('English meaning').value).toBe('');
        expect(clear().disabled).toBe(true);
      });
    });

    describe('after removing the second', () => {
      test('send the first alone', async () => {
        await renderConnectedEditor();
        await fillDag();
        await fireEvent.click(screen.getByRole('button', { name: '+ Another meaning' }));
        await typeInto(input('English meaning 2'), 'Pisces');
        await fireEvent.click(screen.getByRole('button', { name: 'Remove English meaning 2' }));
        expect(screen.queryByLabelText('English meaning 2')).toBeNull();
        expect(imageSearches().map(([label]) => label)).toEqual(['fish', 'דג']);
      });
    });
  });

  describe('the note fields', () => {
    describe('before the part of speech is chosen', () => {
      test('are not shown', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'דג', pointed: 'דָּג', gloss: 'fish' });
        expect(screen.queryByLabelText('Notes', { selector: 'textarea' })).toBeNull();
      });
    });

    describe('once the part of speech is chosen', () => {
      test('are shown, even while another input is blank', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Other');
        expect(noteField('Notes')).toBeTruthy();
      });
    });

    test('explain when to fill a field, outside the field', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Other');
      const readingContext = noteField('Hint for reading the Hebrew');
      expect(readingContext.placeholder).toBe('');
      expect(
        document.getElementById(readingContext.getAttribute('aria-describedby') ?? '')?.textContent,
      ).toBe(FIELD_HELP.readingContext.other.summary);
    });

    test('fold the examples under the summary', async () => {
      await renderConnectedEditor();
      await choosePartOfSpeech('Other');
      const fold = screen.getByText(/ספר could be/).closest('details');
      expect(fold?.open).toBe(false);
      expect(fold?.querySelector('summary')?.textContent).toBe('For example');
    });

    describe('for the notes', () => {
      test('give only a folded example', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Other');
        expect(noteField('Notes').getAttribute('aria-describedby')).toBeNull();
      });
    });

    test('send an edit under its name in Anki', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await typeInto(noteField('Hint for reading the Hebrew'), 'הדג גדול');

      await skipImage();
      expect(await addToDeck(requests)).toMatchObject({
        fields: { 'Reading context': 'הדג גדול' },
      });
    });

    test('send each new line as a line break', async () => {
      const requests = await renderConnectedEditor();
      await fillDag();
      await typeInto(noteField('Notes'), 'first\nsecond');

      await skipImage();
      expect(await addToDeck(requests)).toMatchObject({
        fields: { Notes: 'first<br>second' },
      });
    });

    describe('for the variants', () => {
      test('explain with examples for the part of speech', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Verb');
        await addVariant();
        const answer = noteField('Variant 1: Hebrew answer, with niqqud');
        expect(
          document.getElementById(answer.getAttribute('aria-describedby') ?? '')?.textContent,
        ).toBe(FIELD_HELP.variant1Answer.verb.summary);
      });
    });

    describe('for the production context', () => {
      const mechonit = {
        noteId: 1751762491688,
        word: 'מכונית',
        wordPointed: 'מְכוֹנִית',
        sharedMeanings: ['car'],
        productionContext: '',
      };

      async function fillOto() {
        await fillInputs({ word: 'אוטו', pointed: 'אוֹטוֹ', gloss: 'car' });
        await choosePartOfSpeech('Other');
      }

      test('asks for a hint while the deck has another word for the English', async () => {
        const requests = await renderConnectedEditor({ sameMeaning: [mechonit] });
        await fillOto();
        const listed = await screen.findByText(/also means/);
        expect(listed.textContent?.replace(/\s+/g, ' ').trim()).toBe(
          'מְכוֹנִית also means “car”, and has no hint yet.',
        );
        expect(
          screen.getByText(/so say which one you want/).closest('.text-amber-400'),
        ).toBeTruthy();
        expect(requests.map((request) => request.path)).toContain(
          `/api/anki/same-meaning?meaning=car&word=${encodeURIComponent('אוטו')}`,
        );

        await typeInto(noteField('Hint for remembering the Hebrew'), 'slang');
        expect(screen.getByText('Make sure your hint tells your word apart from:')).toBeTruthy();
        expect(screen.queryByText(/so say which one you want/)).toBeNull();
      });

      test("shows the other word's hint", async () => {
        await renderConnectedEditor({
          sameMeaning: [{ ...mechonit, productionContext: 'formal' }],
        });
        await fillOto();
        expect((await screen.findByText(/also means/)).textContent).toContain(
          'with the hint “formal”.',
        );
      });

      test('says nothing while the deck has no other word for the English', async () => {
        const requests = await renderConnectedEditor();
        await fillOto();
        await vi.waitFor(() =>
          expect(requests.map((request) => request.path)).toContain(
            `/api/anki/same-meaning?meaning=car&word=${encodeURIComponent('אוטו')}`,
          ),
        );
        // The reply lands after the request is made.
        await new Promise((resolve) => setTimeout(resolve));
        expect(screen.queryByText(/also means/)).toBeNull();
      });

      describe('when a verb meaning’s preposition is chosen', () => {
        test('keeps the notice, without searching again', async () => {
          const requests = await renderConnectedEditor({ sameMeaning: [mechonit] });
          await fillInputs({ word: 'אוטו', pointed: 'אוֹטוֹ', gloss: 'car' });
          await choosePartOfSpeech('Verb');
          await screen.findByText(/also means/);

          await choosePreposition('car', 'אֶת');
          expect(screen.getByText(/also means/)).toBeTruthy();
          await new Promise((resolve) => setTimeout(resolve, 400));
          expect(
            requests.filter((request) => request.path.startsWith('/api/anki/same-meaning')),
          ).toHaveLength(1);
        });
      });

      test('leaves out the note being edited', async () => {
        const oto = loadedNote('אוטו');
        const otoFound = { ...mechonit, noteId: oto.noteId, word: 'אוטו', wordPointed: 'אוֹטוֹ' };
        await renderConnectedEditor({ sameMeaning: [otoFound, mechonit], notes: [oto] }, oto);
        await choosePartOfSpeech('Other');
        expect((await screen.findAllByText(/also means/)).map((item) => item.textContent)).toEqual([
          expect.stringContaining('מְכוֹנִית'),
        ]);
      });
    });

    describe('for the examples', () => {
      test('warn of a row that uses no form of the word, until it does', async () => {
        await renderConnectedEditor();
        await fillDag();
        await typeExample(1, { hebrew: 'הדג שוחה.', english: 'The fish swims.' });
        await fireEvent.click(screen.getByRole('button', { name: '+ Another example' }));
        await typeExample(2, { hebrew: 'החתול ישן.', english: 'The cat sleeps.' });
        expect(screen.getByText(/any form of/).textContent?.trim()).toBe(
          "This example doesn't use any form of דג.",
        );
        expect(input('Example 2 in Hebrew').getAttribute('aria-describedby')).toBe(
          screen.getByText(/any form of/).id,
        );
        expect(input('Example 1 in Hebrew').getAttribute('aria-describedby')).toBeNull();

        await typeInto(input('Example 2 in Hebrew'), 'הדג ישן.');
        expect(screen.queryByText(/any form of/)).toBeNull();
      });

      test('remove the row whose × is clicked, even the first', async () => {
        await renderConnectedEditor();
        await fillDag();
        for (const row of [1, 2, 3]) {
          if (row > 1) {
            await fireEvent.click(screen.getByRole('button', { name: '+ Another example' }));
          }
          await typeExample(row, { hebrew: `דג ${row}.`, english: `Fish ${row}.` });
        }
        await fireEvent.click(screen.getByRole('button', { name: 'Remove example 2' }));
        await fireEvent.click(screen.getByRole('button', { name: 'Remove example 1' }));
        expect(exampleRows()).toEqual([{ hebrew: 'דג 3.', english: 'Fish 3.' }]);
      });

      test('clear the last row rather than remove it', async () => {
        await renderConnectedEditor();
        await fillDag();
        function clear() {
          return screen.getByRole('button', { name: 'Clear example 1' }) as HTMLButtonElement;
        }
        expect(clear().disabled).toBe(true);
        await typeExample(1, { hebrew: 'דג.', english: '' });
        await fireEvent.click(clear());
        expect(exampleRows()).toEqual([{ hebrew: '', english: '' }]);
        expect(clear().disabled).toBe(true);
      });
    });

    describe('for a variant', () => {
      test('search images for its prompt, once there is one', async () => {
        await renderConnectedEditor();
        await choosePartOfSpeech('Other');
        await addVariant();
        const prompt = noteField('Variant 1: English prompt');
        const promptField = prompt.closest('[data-image-field]') as HTMLElement;
        const promptImages = within(promptField).getByRole('group', {
          name: 'Images for Variant 1: English prompt',
        });
        expect(within(promptImages).getByText('English').title).toBe('Type the prompt first');
        await typeInto(prompt, 'good tables');
        expect(
          within(promptImages).getByRole('link', { name: 'good tables' }).getAttribute('href'),
        ).toBe('https://www.google.com/search?udm=2&q=good%20tables');
      });
    });
  });

  describe('for a new word', () => {
    test('says so', async () => {
      await renderConnectedEditor();
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('New word');
      expect(document.title).toBe('New word · Hebrew card helper');
    });

    test('focuses the word', async () => {
      await renderConnectedEditor();
      expect(document.activeElement).toBe(input('Hebrew word, without niqqud'));
    });
  });

  describe('the Anki status', () => {
    describe('when connected', () => {
      test('shows only the dot, with the words as its tooltip', async () => {
        await renderConnectedEditor();
        expect(screen.getByText('Connected to Anki').parentElement?.title).toBe(
          'Connected to Anki',
        );
        expect(screen.queryByRole('button', { name: 'Check again' })).toBeNull();
      });
    });

    describe('with a problem', () => {
      test('says it, and checks again on Check again', async () => {
        const requests = stubServer({ ankiForReads: 'closed' });
        render(CardEditor, { claude: { kind: 'ready' } });
        expect((await screen.findByRole('alert')).textContent).toBe(closedAnkiMessage);
        await fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
        const versionReads = requests.filter(
          ({ path, body }) =>
            path === '/api/anki/read' && (body as { action: string }).action === 'version',
        );
        expect(versionReads).toHaveLength(2);
      });
    });
  });

  describe('the sections', () => {
    function sectionHeadings() {
      return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
    }

    test('wait for a part of speech before the note fields', async () => {
      await renderConnectedEditor();
      expect(sectionHeadings()).toEqual(['Word', 'Meanings', 'Grammar', 'Media']);
    });

    test('come in workflow order', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(sectionHeadings()).toEqual([
        'Word',
        'Meanings',
        'Grammar',
        'Media',
        'Hints and examples',
        'Unusual variants',
        'Notes',
      ]);
    });

    test('put the grammar fields with the forms', async () => {
      await renderConnectedEditor();
      await fillDag();
      const grammar = screen.getByRole('region', { name: 'Grammar' });
      expect(within(grammar).getByLabelText('Other forms')).toBeTruthy();
    });
  });

  describe('the fields shown', () => {
    function shownFieldIds() {
      return [...document.querySelectorAll('textarea')].map((textarea) => textarea.id);
    }

    test('leave out the inputs and the media', async () => {
      await renderConnectedEditor();
      await fillDag();
      for (const field of ['word', 'wordPointed', 'meanings', 'images', 'audio']) {
        expect(shownFieldIds()).not.toContain(`field-${field}`);
      }
    });

    test('follow the part of speech', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(shownFieldIds()).toContain('field-forms');
      await choosePartOfSpeech('Verb');
      expect(shownFieldIds()).not.toContain('field-forms');
      expect(shownFieldIds()).toContain('field-notes');
    });

    describe('when a field is hidden after being edited', () => {
      test('sends what composition gives it instead', async () => {
        const requests = await renderConnectedEditor();
        await fillDag();
        await typeInto(noteField('Other forms'), 'f: דָּגָה');
        await chooseNoun('Masculine');
        await typeInto(input('Masculine plural, with niqqud'), 'דָּגִים');

        await skipImage();
        expect(await addToDeck(requests)).toMatchObject({ fields: { Forms: 'pl: דָּגִים' } });
      });

      test('sends it blank when composition gives it nothing', async () => {
        const requests = await renderConnectedEditor();
        await fillDag();
        await typeInto(noteField('Other forms'), 'f: דָּגָה');
        await fillVerb("pa'al", 'דוג', 'דג');
        await choosePreposition('fish', 'None');

        await skipImage();
        expect(await addToDeck(requests)).toMatchObject({ fields: { Forms: '' } });
      });
    });
  });

  describe('the variants', () => {
    function prompt(variant: 1 | 2) {
      return screen.queryByLabelText(`Variant ${variant}: English prompt`, {
        selector: 'textarea',
      }) as HTMLTextAreaElement | null;
    }

    function variantButton() {
      return screen.queryByRole('button', { name: /^\+ (Add a|Another) variant$/ });
    }

    test('wait behind a button each, which shows one and moves to it', async () => {
      await renderConnectedEditor();
      await fillDag();
      expect(screen.getByText(GROUP_HELP['Unusual variants'] ?? '')).toBeTruthy();
      expect(prompt(1)).toBeNull();

      expect(variantButton()?.textContent?.trim()).toBe('+ Add a variant');
      await fireEvent.click(variantButton() as HTMLElement);
      expect(document.activeElement).toBe(prompt(1));
      expect(prompt(2)).toBeNull();

      expect(variantButton()?.textContent?.trim()).toBe('+ Another variant');
      await fireEvent.click(variantButton() as HTMLElement);
      expect(document.activeElement).toBe(prompt(2));
      expect(variantButton()).toBeNull();
    });

    describe('for a note that has one', () => {
      test('shows the first, and offers the second', async () => {
        await renderConnectedEditor({}, kelevNote());
        expect(prompt(1)?.value).toBe('female dog');
        expect(prompt(2)).toBeNull();
        expect(variantButton()?.textContent?.trim()).toBe('+ Another variant');
      });

      test('shows the second, and the first before it', async () => {
        await renderConnectedEditor(
          {},
          kelevNote({
            'Variant 1 prompt': '',
            'Variant 1 answer': '',
            'Variant 2 prompt': 'dogs',
            'Variant 2 answer': 'כְּלָבִים',
          }),
        );
        expect(prompt(1)?.value).toBe('');
        expect(prompt(2)?.value).toBe('dogs');
        expect(variantButton()).toBeNull();
      });
    });

    describe('for a note without one', () => {
      test('shows neither', async () => {
        await renderConnectedEditor(
          {},
          kelevNote({ 'Variant 1 prompt': '', 'Variant 1 answer': '' }),
        );
        expect(prompt(1)).toBeNull();
        expect(variantButton()?.textContent?.trim()).toBe('+ Add a variant');
      });
    });

    describe('once the plural hint fills one', () => {
      test('shows it, and keeps it when it is emptied again', async () => {
        await renderConnectedEditor();
        await fillInputs({ word: 'שולחן', pointed: 'שֻׁלְחָן', gloss: 'table' });
        await chooseNoun('Masculine');
        await typeInto(input('Masculine plural, with niqqud'), 'שֻׁלְחָנוֹת');
        const hint = screen.getByRole('region', { name: 'Irregular plural' });
        await fireEvent.click(within(hint).getByRole('button', { name: /as Variant 1/ }));
        expect(prompt(1)?.value).toBe('good tables');
        expect(prompt(2)).toBeNull();

        await typeInto(noteField('Variant 1: Hebrew answer, with niqqud'), '');
        await typeInto(noteField('Variant 1: English prompt'), '');
        expect(prompt(1)).not.toBeNull();
      });
    });
  });

  describe('the lookup links', () => {
    test('sit beside what they feed', async () => {
      await renderConnectedEditor();
      await typeInto(input('Hebrew word, without niqqud'), 'דג');
      const grammar = screen.getByRole('region', { name: 'Grammar' });
      expect(within(grammar).getByRole('link', { name: 'Pealim' }).getAttribute('href')).toBe(
        `https://www.pealim.com/search/?q=${encodeURIComponent('דג')}`,
      );
      const audio = screen.getByRole('group', { name: 'Audio' });
      expect(within(audio).getByRole('link', { name: 'Forvo' }).getAttribute('href')).toBe(
        `https://forvo.com/word/${encodeURIComponent('דג')}/#he`,
      );
    });
  });

  describe('a link that needs an input still blank', () => {
    test('is disabled and says which input to fill', async () => {
      await renderConnectedEditor();
      const grammar = screen.getByRole('region', { name: 'Grammar' });
      expect(within(grammar).getByText('Pealim').title).toBe(
        'Type the Hebrew word without niqqud first',
      );
      expect(within(imagesBox()).getByText('Hebrew').title).toBe(
        'Type the Hebrew word without niqqud first',
      );
      await typeInto(input('Hebrew word, without niqqud'), 'דג');
      expect(within(imagesBox()).getByRole('link', { name: 'דג' })).toBeTruthy();
      expect(within(imagesBox()).getByText('English').title).toBe('Type the meaning first');
    });
  });
});
