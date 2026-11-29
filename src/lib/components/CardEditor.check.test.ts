// @vitest-environment jsdom
import { fireEvent, screen, within } from '@testing-library/svelte';
import { describe, expect, test } from 'vitest';
import type { NoteCheck } from '#lib/api/ai.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';
import { fromAnkiFields } from '#lib/note-type.ts';
import fieldNames from '#tests/fixtures/anki/model-field-names-hebrew.json' with { type: 'json' };
import {
  addRequests,
  claudeAnswered,
  descriptions,
  fillDag,
  heldReply,
  input,
  kelevNote,
  pressCmdEnter,
  renderConnectedEditor,
  type ServerReplies,
  type ServerRequest,
  saveRequests,
  skipImage,
  typeExample,
  typeInto,
} from './CardEditor.harness.ts';

const wrongGender: NoteCheck = {
  findings: [
    {
      field: 'examples',
      problem: 'דג is masculine, so גדולה should be גדול.',
      rewrite: 'הדג גדול. — The fish is big.',
    },
  ],
};

function checkRequests(requests: ServerRequest[]) {
  return requests.filter((request) => request.path === '/api/ai/check');
}

function checkSection() {
  return screen.getByRole('region', { name: "Claude's check" });
}

async function renderWithClaude(replies: Omit<ServerReplies, 'status'> = {}, note?: LoadedNote) {
  return renderConnectedEditor({ check: () => Response.json(wrongGender), ...replies }, note);
}

// דג, ready to add.
async function fillDagReady() {
  await fillDag();
  await skipImage();
}

describe('CardEditor', () => {
  describe('checking a new note', () => {
    test('says what a check costs, on each button that asks for one', async () => {
      await renderWithClaude();
      await fillDagReady();
      const asking = ['Check and add', 'Check only'].map((name) =>
        descriptions(screen.getByRole('button', { name })),
      );
      expect(asking).toEqual([[CLAUDE_CALL_COST], [CLAUDE_CALL_COST]]);
      expect(descriptions(screen.getByRole('button', { name: 'Add without check' }))).toEqual([]);
    });

    test('reviews it on the first Cmd+Enter, sending its fields, and adds on the second', async () => {
      const requests = await renderWithClaude();
      await fillDagReady();
      await typeExample(1, { hebrew: 'הדג גדולה.', english: 'The fish is big.' });
      await pressCmdEnter();
      expect(
        screen.getByText('Ready to add. Nothing goes into your deck until you click Add to deck.'),
      ).toBeTruthy();
      expect(addRequests(requests)).toEqual([]);
      expect(checkRequests(requests)).toEqual([
        {
          method: 'POST',
          path: '/api/ai/check',
          body: {
            partOfSpeech: 'other',
            fields: fromAnkiFields({
              ...Object.fromEntries(fieldNames.map((name) => [name, ''])),
              Word: 'דג',
              'Word pointed': 'דָּג',
              Meanings: 'fish',
              Answer: 'דג',
              'Answer pointed': 'דָּג',
              'Part of speech': 'other',
              Examples:
                '<bdi lang="he"><b>הדג</b> גדולה.</bdi><span class="sep"> — </span>' +
                '<span lang="en">The fish is big.</span>',
            }),
          },
        },
      ]);

      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
    });

    test('shows each finding with its field and rewrite', async () => {
      await renderWithClaude();
      await fillDagReady();
      await fireEvent.click(screen.getByRole('button', { name: 'Check and add' }));
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkSection().textContent?.replace(/\s+/g, ' ').trim()).toBe(
        'Claude found these. Fix what you agree with: ' +
          'Examples: דג is masculine, so גדולה should be גדול. Try: הדג גדול. — The fish is big.',
      );
    });

    test('says so when Claude finds nothing', async () => {
      await renderWithClaude({ check: () => Response.json({ findings: [] }) });
      await fillDagReady();
      await pressCmdEnter();
      expect(await screen.findByText('Claude found no problems.')).toBeTruthy();
    });

    describe('when the check fails', () => {
      test('says why, and still adds', async () => {
        const requests = await renderWithClaude({
          check: () => Response.json({ message: 'Claude declined to answer.' }, { status: 502 }),
        });
        await fillDagReady();
        await pressCmdEnter();
        expect(
          await screen.findByText("Claude couldn't check this word: Claude declined to answer."),
        ).toBeTruthy();
        await claudeAnswered();
        await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
        await screen.findByText('Added to the deck.');
        expect(addRequests(requests)).toHaveLength(1);
      });
    });

    describe('before Claude answers', () => {
      test('refuses to add until it does', async () => {
        const { reply: check, send } = heldReply<NoteCheck>();
        const requests = await renderWithClaude({ check });
        await fillDagReady();
        await pressCmdEnter();
        expect(screen.getByText('Claude is checking this word…')).toBeTruthy();
        const addToDeck = screen.getByRole('button', { name: 'Add to deck' }) as HTMLButtonElement;
        expect(addToDeck.disabled).toBe(true);
        await pressCmdEnter();
        await fireEvent.click(addToDeck);
        expect(addRequests(requests)).toEqual([]);

        send(wrongGender);
        await within(checkSection()).findByText(/should be גדול/);
        expect(addToDeck.disabled).toBe(false);
        await pressCmdEnter();
        await screen.findByText('Added to the deck.');
        expect(addRequests(requests)).toHaveLength(1);
      });
    });

    describe('when cancelled', () => {
      test('adds nothing, and abandons the check', async () => {
        const { reply: check, signal } = heldReply<NoteCheck>();
        const requests = await renderWithClaude({ check });
        await fillDagReady();
        await pressCmdEnter();
        await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(signal()?.aborted).toBe(true);
        expect(screen.getByRole('button', { name: 'Check and add' })).toBeTruthy();
        expect(addRequests(requests)).toEqual([]);
      });
    });
  });

  describe('checking an edit', () => {
    test('shows the findings beside what will change', async () => {
      const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      await typeInto(input('English meaning'), 'hound');
      await pressCmdEnter();
      expect(screen.getByText('Saving changes these fields in Anki:')).toBeTruthy();
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkRequests(requests)[0]?.body).toMatchObject({
        partOfSpeech: 'noun',
        fields: { meanings: 'hound' },
      });

      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests)).toHaveLength(1);
    });
  });

  describe('changing the note during a review', () => {
    const OUTDATED = 'You changed this word after Claude checked it.';

    async function reviewThenFix() {
      const requests = await renderWithClaude();
      await fillDagReady();
      await typeExample(1, { hebrew: 'הדג גדולה.', english: 'The fish is big.' });
      await pressCmdEnter();
      await within(checkSection()).findByText(/should be גדול/);
      await typeExample(1, { hebrew: 'הדג גדול.', english: 'The fish is big.' });
      return requests;
    }

    test('offers nothing new while the note is as Claude checked it', async () => {
      await renderWithClaude();
      await fillDagReady();
      await pressCmdEnter();
      await within(checkSection()).findByText(/should be גדול/);
      expect(screen.queryByRole('button', { name: 'Check and add' })).toBeNull();
      expect(screen.queryByText(OUTDATED)).toBeNull();
    });

    test('says the findings are outdated, and says what checking again costs', async () => {
      await reviewThenFix();
      expect(within(checkSection()).getByText(OUTDATED)).toBeTruthy();
      expect(descriptions(screen.getByRole('button', { name: 'Check and add' }))).toEqual([
        CLAUDE_CALL_COST,
      ]);
    });

    test('checks the fix on Cmd+Enter, and adds on the next', async () => {
      const requests = await reviewThenFix();
      await pressCmdEnter();
      await claudeAnswered();
      expect(checkRequests(requests)).toHaveLength(2);
      expect(addRequests(requests)).toEqual([]);
      expect(screen.queryByRole('button', { name: 'Check and add' })).toBeNull();
      expect(screen.queryByText(OUTDATED)).toBeNull();
      expect(screen.getByRole('button', { name: 'Add to deck' })).toBeTruthy();

      await pressCmdEnter();
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
    });

    test('adds the fix without checking it again', async () => {
      const requests = await reviewThenFix();
      expect(screen.queryByRole('button', { name: 'Add to deck' })).toBeNull();
      expect(
        screen.getByText(
          'Ready to add. Nothing goes into your deck until you click Add without check.',
        ),
      ).toBeTruthy();
      await fireEvent.click(screen.getByRole('button', { name: 'Add without check' }));
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
      expect(checkRequests(requests)).toHaveLength(1);
    });

    test('offers no check when the review skipped it', async () => {
      await renderWithClaude();
      await fillDagReady();
      await fireEvent.click(screen.getByRole('button', { name: 'Add without check' }));
      await typeExample(1, { hebrew: 'הדג גדול.', english: 'The fish is big.' });
      expect(screen.queryByRole('button', { name: 'Check and add' })).toBeNull();
    });
  });

  describe('skipping the check', () => {
    test('reviews a new note without asking Claude, and adds on confirming', async () => {
      const requests = await renderWithClaude();
      await fillDagReady();
      await fireEvent.click(screen.getByRole('button', { name: 'Add without check' }));
      expect(
        screen.getByText('Ready to add. Nothing goes into your deck until you click Add to deck.'),
      ).toBeTruthy();
      expect(screen.queryByRole('region', { name: "Claude's check" })).toBeNull();
      expect(addRequests(requests)).toEqual([]);

      await fireEvent.click(screen.getByRole('button', { name: 'Add to deck' }));
      await screen.findByText('Added to the deck.');
      expect(addRequests(requests)).toHaveLength(1);
      expect(checkRequests(requests)).toEqual([]);
    });

    test('saves an edit on confirming, without asking Claude', async () => {
      const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      const skip = screen.getByRole('button', { name: 'Save without check' }) as HTMLButtonElement;
      expect(skip.disabled).toBe(true);
      await typeInto(input('English meaning'), 'hound');
      await fireEvent.click(skip);
      expect(screen.getByText('Saving changes these fields in Anki:')).toBeTruthy();

      await pressCmdEnter();
      await screen.findByText('Saved to Anki.');
      expect(saveRequests(requests)).toHaveLength(1);
      expect(checkRequests(requests)).toEqual([]);
    });

    test('hides an earlier check, and abandons one still running', async () => {
      const { reply: check, signal } = heldReply<NoteCheck>();
      await renderWithClaude({ check });
      await fillDagReady();
      await fireEvent.click(screen.getByRole('button', { name: 'Check only' }));
      await fireEvent.click(screen.getByRole('button', { name: 'Add without check' }));
      expect(signal()?.aborted).toBe(true);
      expect(screen.queryByRole('region', { name: "Claude's check" })).toBeNull();
      expect(
        (screen.getByRole('button', { name: 'Add to deck' }) as HTMLButtonElement).disabled,
      ).toBe(false);
    });
  });

  describe('checking only', () => {
    function checkOnly() {
      return screen.getByRole('button', { name: 'Check only' });
    }

    test('checks a loaded note with nothing changed, saving nothing', async () => {
      const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      expect(
        (screen.getByRole('button', { name: 'Check and save' }) as HTMLButtonElement).disabled,
      ).toBe(true);
      await fireEvent.click(checkOnly());
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkRequests(requests)[0]?.body).toMatchObject({
        partOfSpeech: 'noun',
        fields: { word: 'כלב', meanings: 'dog' },
      });
      expect(saveRequests(requests)).toEqual([]);
    });

    describe('when nothing changed since the last check', () => {
      test('shows the last answer rather than asking again', async () => {
        const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
        await screen.findByRole('button', { name: 'Suggest with Claude' });
        await fireEvent.click(checkOnly());
        await within(checkSection()).findByText(/should be גדול/);
        await fireEvent.click(checkOnly());
        await within(checkSection()).findByText(/should be גדול/);
        expect(checkRequests(requests)).toHaveLength(1);
      });

      test('reviews with the last answer, and adds without waiting', async () => {
        const requests = await renderWithClaude();
        await fillDagReady();
        await fireEvent.click(checkOnly());
        await within(checkSection()).findByText(/should be גדול/);
        await pressCmdEnter();
        expect(
          screen.getByText(
            'Ready to add. Nothing goes into your deck until you click Add to deck.',
          ),
        ).toBeTruthy();
        expect(within(checkSection()).getByText(/should be גדול/)).toBeTruthy();
        await pressCmdEnter();
        await screen.findByText('Added to the deck.');
        expect(addRequests(requests)).toHaveLength(1);
        expect(checkRequests(requests)).toHaveLength(1);
      });
    });

    test('asks again once a field changes', async () => {
      const requests = await renderWithClaude({ notes: [kelevNote()] }, kelevNote());
      await screen.findByRole('button', { name: 'Suggest with Claude' });
      await fireEvent.click(checkOnly());
      await within(checkSection()).findByText(/should be גדול/);
      await typeInto(input('English meaning'), 'hound');
      expect(
        within(checkSection()).getByText('You changed this word after Claude checked it.'),
      ).toBeTruthy();
      await fireEvent.click(checkOnly());
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkRequests(requests)).toHaveLength(2);
    });

    test('asks again after a check fails', async () => {
      let replies = 0;
      const requests = await renderWithClaude({
        check: () =>
          ++replies === 1
            ? Response.json({ message: 'Claude declined to answer.' }, { status: 502 })
            : Response.json(wrongGender),
      });
      await fillDagReady();
      await fireEvent.click(checkOnly());
      await screen.findByText("Claude couldn't check this word: Claude declined to answer.");
      await fireEvent.click(checkOnly());
      await within(checkSection()).findByText(/should be גדול/);
      expect(checkRequests(requests)).toHaveLength(2);
    });
  });
});
