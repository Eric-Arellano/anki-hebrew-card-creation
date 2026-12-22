<script module lang="ts">
import type { NeededInput } from '@anki-hebrew/card/draft.ts';

// What the human must still fill in: on a card they haven't touched, whatever is starred, or else
// these inputs, each with the name the bar gives it.
export type InputsBlocker =
  | { kind: 'untouched' }
  | { kind: 'needed'; inputs: readonly { input: NeededInput; name: string }[] };
</script>

<script lang="ts">
import { onDestroy, untrack } from 'svelte';
import { type CardType, cardsMadeBy } from '@anki-hebrew/anki/card-types.ts';
import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import { ankiFieldAsLines } from '@anki-hebrew/anki/media.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { accessAfterFailure, askForNoteCheck } from '#lib/ai/ask.ts';
import type { CheckRequest } from '#lib/ai/check.ts';
import { addNote, type LoadedNote, saveNote, storeMedia } from '#lib/api/anki.ts';
import { errorDetails, errorMessage, RouteError } from '#lib/api/http.ts';
import type { NewAttachment } from '@anki-hebrew/card/attachments.ts';
import {
  fieldKeyNamed,
  fieldLabelNamed,
  fromAnkiFields,
  type PartOfSpeech,
} from '@anki-hebrew/anki/note-type.ts';
import { shortcutKeys } from '#lib/shortcut.ts';
import ClaudeCost from '../ui/ClaudeCost.svelte';
import FieldLine from '../ui/FieldLine.svelte';
import InputLink from '../ui/InputLink.svelte';
import ClaudeCheck, { type Checking } from './ClaudeCheck.svelte';

let {
  attachments,
  fieldsWith,
  onnextcard,
  heldNote,
  onsaved,
  onloadagain,
  claudeReady,
  onclaudeoff,
  ankiBlocker,
  inputsBlocker,
  partOfSpeech,
}: {
  // Each file the note will hold that Anki doesn't yet, once.
  attachments: readonly NewAttachment[];
  // Keyed by Anki field name. Fields need the names Anki stored the media under, which only exist
  // once it has been stored, so this takes each name requested to the one Anki used.
  fieldsWith: (storedAs: ReadonlyMap<string, string>) => Record<string, string>;
  // Called when the human moves on. Nothing clears by itself after a save, because they may still
  // fix something and save again.
  onnextcard?: () => void;
  // The note being edited, as Anki last answered with it, or `undefined` for a new note.
  heldNote: LoadedNote | undefined;
  // The note as Anki holds it after it is added or saved, which the next save builds on.
  onsaved?: (note: LoadedNote) => void;
  // Replaces the draft with the note as Anki now holds it.
  onloadagain?: () => Promise<void>;
  // Without Claude, the bar offers no check, so its buttons don't mention one.
  claudeReady: boolean;
  onclaudeoff?: (access: ClaudeAccess) => void;
  // Why Anki can't take the note yet. The header says what the problem is, so the bar points there.
  ankiBlocker: 'checking' | 'problem' | undefined;
  // Which inputs are still blank, each a link to its input in the bar.
  inputsBlocker: InputsBlocker | undefined;
  partOfSpeech: PartOfSpeech | undefined;
} = $props();

type Saving =
  | { kind: 'idle' }
  | { kind: 'reviewing'; withClaude: boolean }
  // A check the human asked for outside a review, which saves nothing.
  | { kind: 'checked' }
  | { kind: 'sending' }
  | { kind: 'added' }
  | { kind: 'saved' }
  | { kind: 'duplicate'; message: string }
  | { kind: 'stale'; message: string }
  | { kind: 'failed'; message: string };

let saving: Saving = $state.raw({ kind: 'idle' });

const id = $props.id();
const checkCostId = `${id}-check-cost`;
const checkOnlyCostId = `${id}-check-only-cost`;
const recheckCostId = `${id}-recheck-cost`;
const recheckOnlyCostId = `${id}-recheck-only-cost`;

// The last note Claude was asked about, serialized, and its answer. Asking about the same note
// again reuses the answer, since each check costs money; only a failed one is asked again.
let claude: { asked: string; checking: Checking } | undefined = $state.raw();
let claudeController: AbortController | undefined;
const claudeIsChecking = $derived(claude?.checking.kind === 'checking');
// The human edited the note after Claude was asked about it, so its answer may no longer hold.
const claudeOutdated = $derived.by(() => {
  const check = noteToCheck();
  return claude !== undefined && check !== undefined && claude.asked !== JSON.stringify(check);
});

async function askClaude(request: CheckRequest) {
  const asked = JSON.stringify(request);
  if (claude?.asked === asked && claude.checking.kind !== 'failed') return;
  claudeController?.abort();
  const controller = new AbortController();
  claudeController = controller;
  claude = { asked, checking: { kind: 'checking' } };
  try {
    const { findings } = await askForNoteCheck(request, controller.signal);
    if (!controller.signal.aborted) claude = { asked, checking: { kind: 'checked', findings } };
  } catch (error) {
    if (!controller.signal.aborted) {
      claude = {
        asked,
        checking: { kind: 'failed', message: errorMessage(error), details: errorDetails(error) },
      };
      const off = accessAfterFailure(error);
      if (off !== undefined) onclaudeoff?.(off);
    }
  }
}

function abandonCheck() {
  if (!claudeIsChecking) return;
  claudeController?.abort();
  claude = undefined;
}

onDestroy(() => claudeController?.abort());

// Before storing, a new file goes by the name requested, which is all the review shows of it.
const unstored = $derived(new Map(attachments.map(({ filename }) => [filename, filename])));
const changes = $derived(
  heldNote === undefined ? {} : changedFields(heldNote.fields, fieldsWith(unstored)),
);
const fields = $derived(fromAnkiFields(fieldsWith(unstored)));

// The cards adding the note makes, or for an edit, the ones saving it adds. Anki never removes a
// card when a field empties, so a save only ever adds.
const newCards = $derived.by(() => {
  const after = cardsMadeBy(fields);
  if (heldNote === undefined) return after;
  const before = cardsMadeBy(fromAnkiFields(heldNote.fields));
  return after.filter((card) => !before.includes(card));
});

const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five'];
const list = new Intl.ListFormat('en', { type: 'conjunction' });

function cardsNamed(cards: readonly CardType[]): string {
  const count = `${NUMBERS[cards.length] ?? cards.length} ${cards.length === 1 ? 'card' : 'cards'}`;
  return `${count}: ${list.format(cards)}`;
}

const NOTHING_CHANGED = 'No changes to save.';
// An empty card would list every starred field, which the stars already mark.
const UNTOUCHED = 'Fill in the starred fields.';

function inputsBlockerText(inputs: InputsBlocker): string {
  if (inputs.kind === 'untouched') return UNTOUCHED;
  return `Still needed: ${inputs.inputs.map(({ name }) => name).join(', ')}`;
}

const ANKI_BLOCKERS = {
  checking: 'Checking Anki…',
  problem: "Anki can't take this word until you fix the problem at the top of the page.",
} as const;

const blocker = $derived(
  (ankiBlocker && ANKI_BLOCKERS[ankiBlocker]) ??
    (inputsBlocker && inputsBlockerText(inputsBlocker)) ??
    (heldNote !== undefined && Object.keys(changes).length === 0 ? NOTHING_CHANGED : undefined),
);

// Only for an edit, where it checks a note with nothing to save. A new word's check stops at the
// review anyway, where a fix can be checked again.
const checksOnly = $derived(claudeReady && partOfSpeech !== undefined && heldNote !== undefined);
const checkLabel = $derived(heldNote === undefined ? 'Check and add' : 'Check and save');
// The button that skips Claude's check, which says so only beside one that checks.
const skipCheckLabel = $derived.by(() => {
  if (!claudeReady) return heldNote === undefined ? 'Add' : 'Save';
  return heldNote === undefined ? 'Add without check' : 'Save without check';
});
// In a closure, since at the top level TypeScript narrows `saving` to its initial value.
const cannotReview = $derived.by(() => blocker !== undefined || saving.kind === 'sending');
// Until the human changes the note they just added or saved, moving on is what's left to do.
const nextWordLeads = $derived.by(
  () => (saving.kind === 'added' || saving.kind === 'saved') && Object.keys(changes).length === 0,
);
// An edit made after Claude's answer offers the bar's choices again, with checking leading, since
// the edit is usually a fix worth checking. Saving stays one click away for when the fix was
// Claude's own rewrite.
const reviewOutdated = $derived.by(
  () => saving.kind === 'reviewing' && saving.withClaude && claudeOutdated,
);
// The labels from before the review while it is outdated, since the choice is the same one again.
const confirmLabel = $derived.by(() => {
  if (reviewOutdated) return skipCheckLabel;
  return heldNote === undefined ? 'Add to deck' : 'Save changes';
});

function noteToCheck(): CheckRequest | undefined {
  return partOfSpeech === undefined ? undefined : { partOfSpeech, fields };
}

// Every add and save is reviewed, so a save shows what it will change, and Claude checks the note
// unless the human skips it. The part of speech is a required input, so a note without a blocker
// always has a check.
function review({ withClaude }: { withClaude: boolean }) {
  if (cannotReview) return;
  if (withClaude) {
    const check = noteToCheck();
    if (check === undefined) return;
    askClaude(check);
  } else {
    abandonCheck();
  }
  saving = { kind: 'reviewing', withClaude };
}

// Even when nothing differs from Anki, so a finished note can be checked.
function checkNow() {
  const check = noteToCheck();
  if (check === undefined || saving.kind === 'sending') return;
  saving = { kind: 'checked' };
  askClaude(check);
}

// Within a review, so fixing what Claude found and checking the fix doesn't start the review over.
async function recheck({ thenConfirm }: { thenConfirm: boolean }) {
  const check = noteToCheck();
  if (check === undefined) return;
  await askClaude(check);
  // The human has seen the review already, so a clean answer needs no second look. Anything Claude
  // finds, a failed check, or an edit made while Claude was checking holds the save.
  if (!thenConfirm || saving.kind !== 'reviewing' || claudeOutdated) return;
  if (claude?.checking.kind === 'checked' && claude.checking.findings.length === 0) confirm();
}

function confirmWithoutCheck() {
  abandonCheck();
  confirm();
}

// Only once Claude has answered, so its findings are seen before the note is saved. A failed
// check doesn't hold the save, since the check only advises.
function confirm() {
  if (claudeIsChecking) return;
  if (heldNote === undefined) add({ allowDuplicate: false });
  else save();
}

function isConflict(error: unknown): boolean {
  return error instanceof RouteError && error.status === 409;
}

// One at a time, because each body can be megabytes and AnkiConnect handles one request at a time.
// Stored here rather than on attach, so an abandoned draft leaves nothing in Anki. Saving
// twice is harmless, since the same bytes keep the same name.
async function storeAttachments(): Promise<ReadonlyMap<string, string>> {
  const stored: [requested: string, used: string][] = [];
  try {
    for (const { filename, blob } of attachments) {
      stored.push([filename, await storeMedia(filename, blob)]);
    }
  } catch (error) {
    throw new Error(
      `Not saved, because Anki couldn't store the images or audio. ${errorMessage(error)}`,
    );
  }
  return new Map(stored);
}

// Once added, `heldNote` is the new note, so the next save updates it rather than adding another.
async function add(options: { allowDuplicate: boolean }) {
  if (heldNote !== undefined || blocker !== undefined) return;
  saving = { kind: 'sending' };
  try {
    onsaved?.(await addNote(fieldsWith(await storeAttachments()), options));
    saving = { kind: 'added' };
  } catch (error) {
    const message = errorMessage(error);
    saving = isConflict(error) ? { kind: 'duplicate', message } : { kind: 'failed', message };
  }
}

async function save() {
  if (heldNote === undefined || blocker !== undefined) return;
  const note = heldNote;
  saving = { kind: 'sending' };
  try {
    const storedAs = await storeAttachments();
    onsaved?.(await saveNote(note, changedFields(note.fields, fieldsWith(storedAs))));
    saving = { kind: 'saved' };
  } catch (error) {
    const message = errorMessage(error);
    saving = isConflict(error) ? { kind: 'stale', message } : { kind: 'failed', message };
  }
}

async function loadAgain() {
  try {
    await onloadagain?.();
  } catch (error) {
    saving = { kind: 'failed', message: errorMessage(error) };
  }
}

// The keys `onkeydown` answers, for the button they press.
const SHORTCUT = 'Meta+Enter Control+Enter';
const shortcutLabel = shortcutKeys('Enter', navigator.userAgent);

function onkeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
  event.preventDefault();
  if (saving.kind === 'reviewing') {
    if (reviewOutdated) recheck({ thenConfirm: true });
    else confirm();
  } else review({ withClaude: claudeReady });
}

// The bar sticks over the window's bottom edge, and in a review it can fill most of a narrow
// window. As the page's scroll padding, its height keeps whatever scrolls into view above it: a
// field a link here jumps to, or one Tab reaches.
let height = $state(0);
$effect(() => {
  document.documentElement.style.scrollPaddingBottom = `${height}px`;
  return () => {
    document.documentElement.style.scrollPaddingBottom = '';
  };
});

function focus(element: HTMLElement) {
  element.focus();
}

// Not once the note is outdated, since the human is then editing a field. Untracked, so undoing an
// edit doesn't pull focus out of that field either.
function focusUnlessOutdated(element: HTMLElement) {
  if (!untrack(() => reviewOutdated)) element.focus();
}
</script>

<svelte:window {onkeydown} />

<!-- One side of a field's change, as the card shows it, unless only the markup changed, which the
     text alone wouldn't show. `other` is the other side. -->
{#snippet changeRow(
  side: 'Before' | 'After' | 'Added' | 'Removed',
  name: string,
  html: string,
  other: string,
)}
  {@const lines = ankiFieldAsLines(html)}
  <dd
    class={[
      'mt-1 flex gap-2 rounded px-2 py-1',
      side === 'Before' || side === 'Removed' ? 'bg-red-950/40' : 'bg-green-950/40',
    ]}
  >
    <span class="shrink-0 text-taupe-400">{side}:</span>
    <div class="min-w-0">
      {#if JSON.stringify(lines) === JSON.stringify(ankiFieldAsLines(other))}
        <code dir="auto" class="break-all whitespace-pre-wrap">{html}</code>
      {:else}
        {#each lines as line, index (index)}
          <FieldLine field={fieldKeyNamed(name)} {line} class="block break-words" />
        {/each}
      {/if}
    </div>
  </dd>
{/snippet}

<!-- Inside the button that Cmd+Enter presses. It stays out of the button's name, as the cost
     does, and `aria-keyshortcuts` names the keys instead. -->
{#snippet shortcut()}
  <kbd aria-hidden="true" class="border-white/30 bg-transparent text-xs text-white/80">
    {shortcutLabel}
  </kbd>
{/snippet}

<section
  bind:offsetHeight={height}
  aria-label="Save"
  class="sticky bottom-0 flex flex-wrap items-center gap-2 rounded-t-xl border border-b-0 border-taupe-700 border-t-2 border-t-sky-500 bg-taupe-900 p-4 shadow-[0_-8px_24px_-6px_rgb(0_0_0/0.2)]"
>
  {#if saving.kind === 'reviewing'}
    <!-- Not once outdated, since Check and add adds too, and the outdated line says what changed. -->
    {#if heldNote === undefined}
      {#if !reviewOutdated}
        <p class="basis-full">
          Adding <bdi lang="he">{fields.word}</bdi> will make {cardsNamed(newCards)}.
        </p>
      {/if}
    {:else}
      <p class="basis-full">Saving will change these fields in Anki:</p>
      <dl class="max-h-[40vh] basis-full space-y-3 overflow-y-auto">
        {#each Object.entries(changes) as [name, after] (name)}
          {@const before = heldNote.fields[name] ?? ''}
          <div>
            <dt class="font-medium">{fieldLabelNamed(name)}</dt>
            {#if before !== ''}
              {@render changeRow(after === '' ? 'Removed' : 'Before', name, before, after)}
            {/if}
            {#if after !== ''}
              {@render changeRow(before === '' ? 'Added' : 'After', name, after, before)}
            {/if}
          </div>
        {/each}
      </dl>
      {#if newCards.length > 0}
        <p class="basis-full">Saving will also make {cardsNamed(newCards)}.</p>
      {/if}
    {/if}
    {#if saving.withClaude && claude !== undefined}
      <ClaudeCheck checking={claude.checking} outdated={claudeOutdated} />
    {/if}
    {#if reviewOutdated}
      <button
        type="button"
        class="button-primary"
        aria-describedby={recheckCostId}
        aria-keyshortcuts={SHORTCUT}
        onclick={() => recheck({ thenConfirm: true })}
      >
        {checkLabel}
        <ClaudeCost id={recheckCostId} />
        {@render shortcut()}
      </button>
    {/if}
    <!-- Focused, so the Cmd+Enter that opened this step is followed by a deliberate second one.
         A disabled button can't take focus, so it is focused once Claude answers. It stays
         mounted while the review is outdated, so an edit doesn't pull focus out of the field. -->
    <button
      type="button"
      class={reviewOutdated ? undefined : 'button-primary'}
      disabled={blocker !== undefined || (claudeIsChecking && !reviewOutdated)}
      title={claudeIsChecking && !reviewOutdated
        ? 'Waiting for Claude to finish checking.'
        : undefined}
      aria-keyshortcuts={reviewOutdated ? undefined : SHORTCUT}
      {@attach claudeIsChecking ? undefined : focusUnlessOutdated}
      onclick={reviewOutdated ? confirmWithoutCheck : confirm}
    >
      {confirmLabel}
      {#if !reviewOutdated}
        {@render shortcut()}
      {/if}
    </button>
    {#if reviewOutdated && checksOnly}
      <button
        type="button"
        aria-describedby={recheckOnlyCostId}
        onclick={() => recheck({ thenConfirm: false })}
      >
        Check only
        <ClaudeCost id={recheckOnlyCostId} />
      </button>
    {/if}
    <button
      type="button"
      onclick={() => {
        abandonCheck();
        saving = { kind: 'idle' };
      }}
    >
      Cancel
    </button>
  {:else}
    <button
      type="button"
      class={nextWordLeads ? undefined : 'button-primary'}
      disabled={cannotReview}
      title={blocker}
      aria-describedby={claudeReady ? checkCostId : undefined}
      aria-keyshortcuts={SHORTCUT}
      onclick={() => review({ withClaude: claudeReady })}
    >
      {claudeReady ? checkLabel : skipCheckLabel}
      {#if claudeReady}
        <ClaudeCost id={checkCostId} />
      {/if}
      {@render shortcut()}
    </button>
    {#if claudeReady}
      <button
        type="button"
        disabled={cannotReview}
        title={blocker}
        onclick={() => review({ withClaude: false })}
      >
        {skipCheckLabel}
      </button>
    {/if}
    {#if checksOnly}
      <button
        type="button"
        disabled={saving.kind === 'sending'}
        aria-describedby={checkOnlyCostId}
        onclick={checkNow}
      >
        Check only
        <ClaudeCost id={checkOnlyCostId} />
      </button>
    {/if}
    {#if saving.kind === 'checked' && claude !== undefined}
      <ClaudeCheck checking={claude.checking} outdated={claudeOutdated} />
    {:else if saving.kind === 'added' || saving.kind === 'saved'}
      <p>{saving.kind === 'added' ? 'Added to the deck.' : 'Saved to Anki.'}</p>
      <!-- Focused, so Enter is all the next word takes. -->
      <button
        type="button"
        class={nextWordLeads ? 'button-primary' : undefined}
        {@attach focus}
        onclick={onnextcard}
      >
        Next word
      </button>
    {:else if saving.kind === 'duplicate'}
      <!-- Not focused, so adding a second note with the same Hebrew always takes a click. -->
      <p role="alert" class="text-red-400">
        {saving.message}
        If yours is a different word with the same spelling, click “Add anyway”.
      </p>
      <button type="button" onclick={() => add({ allowDuplicate: true })}>Add anyway</button>
    {:else if saving.kind === 'stale'}
      <p role="alert" class="text-red-400">
        {saving.message}
        Click “Load again” to see Anki's version. Loading replaces your changes here.
      </p>
      <button type="button" onclick={loadAgain}>Load again</button>
    {:else if saving.kind === 'failed'}
      <p role="alert" class="text-red-400">{saving.message}</p>
    {:else if ankiBlocker === 'problem'}
      <p class="text-taupe-400">{ANKI_BLOCKERS.problem}</p>
    {:else if inputsBlocker?.kind === 'untouched'}
      <p class="text-taupe-400">{UNTOUCHED}</p>
    {:else if inputsBlocker !== undefined}
      <p class="text-taupe-400">
        Still needed:
        {#each inputsBlocker.inputs as { input, name }, index (input)}
          {index === 0 ? '' : ', '}<InputLink {input} {name} />
        {/each}
      </p>
    {:else if blocker === NOTHING_CHANGED}
      <p class="text-taupe-400">{NOTHING_CHANGED}</p>
    {:else if heldNote !== undefined && Object.keys(changes).length > 0}
      <p class="text-taupe-400">
        Will change: {Object.keys(changes).map(fieldLabelNamed).join(', ')}
      </p>
    {/if}
  {/if}
</section>
