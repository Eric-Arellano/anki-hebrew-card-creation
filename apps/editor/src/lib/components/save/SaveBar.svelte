<script lang="ts">
import { onDestroy, untrack } from 'svelte';
import { changedFields } from '@anki-hebrew/anki/changed-fields.ts';
import { ankiFieldAsLines } from '@anki-hebrew/anki/media.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { accessAfterFailure, type CheckRequest, fetchNoteCheck } from '#lib/api/ai.ts';
import { addNote, type LoadedNote, saveNote, storeMedia } from '#lib/api/anki.ts';
import { errorDetails, errorMessage, RouteError } from '#lib/api/http.ts';
import type { NewAttachment } from '@anki-hebrew/card/attachments.ts';
import {
  fieldKeyNamed,
  fieldLabelNamed,
  fromAnkiFields,
  type PartOfSpeech,
} from '@anki-hebrew/anki/note-type.ts';
import ClaudeCost from '../ui/ClaudeCost.svelte';
import FieldLine from '../ui/FieldLine.svelte';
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
  // Without Claude, every add and save skips the check, so the bar offers only that.
  claudeReady: boolean;
  onclaudeoff?: (access: ClaudeAccess) => void;
  // Why Anki can't take the note yet. The header says what the problem is, so the bar points there.
  ankiBlocker: 'checking' | 'problem' | undefined;
  // Which inputs are still blank, spelled out in the bar.
  inputsBlocker: string | undefined;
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
    const { findings } = await fetchNoteCheck(request, controller.signal);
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

const NOTHING_CHANGED = 'No changes to save.';

const ANKI_BLOCKERS = {
  checking: 'Checking Anki…',
  problem: "Anki can't take this word until you fix the problem at the top of the page.",
} as const;

const blocker = $derived(
  (ankiBlocker && ANKI_BLOCKERS[ankiBlocker]) ??
    inputsBlocker ??
    (heldNote !== undefined && Object.keys(changes).length === 0 ? NOTHING_CHANGED : undefined),
);

const checks = $derived(claudeReady && partOfSpeech !== undefined);
const checkLabel = $derived(heldNote === undefined ? 'Check and add' : 'Check and save');
const withoutCheckLabel = $derived(
  heldNote === undefined ? 'Add without check' : 'Save without check',
);
// In a closure, since at the top level TypeScript narrows `saving` to its initial value.
const cannotReview = $derived.by(() => blocker !== undefined || saving.kind === 'sending');
// An edit made after Claude's answer offers the bar's choices again, with checking leading, since
// the edit is usually a fix worth checking. Saving stays one click away for when the fix was
// Claude's own rewrite.
const reviewOutdated = $derived.by(
  () => saving.kind === 'reviewing' && saving.withClaude && claudeOutdated,
);
// The labels from before the review while it is outdated, since the choice is the same one again.
const confirmLabel = $derived.by(() => {
  if (reviewOutdated) return withoutCheckLabel;
  return heldNote === undefined ? 'Add to deck' : 'Save changes';
});

function noteToCheck(): CheckRequest | undefined {
  return partOfSpeech === undefined
    ? undefined
    : { partOfSpeech, fields: fromAnkiFields(fieldsWith(unstored)) };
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
    throw new Error(`Not saved: storing media failed. ${errorMessage(error)}`);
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

function onkeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return;
  event.preventDefault();
  if (saving.kind === 'reviewing') {
    if (reviewOutdated) recheck({ thenConfirm: true });
    else confirm();
  } else review({ withClaude: claudeReady });
}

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

<!-- As the card shows it, unless only the markup changed, which the text alone wouldn't show. -->
{#snippet fieldValue(name: string, html: string, other: string)}
  {@const lines = ankiFieldAsLines(html)}
  {#if html === ''}
    <span class="text-taupe-400">(blank)</span>
  {:else if JSON.stringify(lines) === JSON.stringify(ankiFieldAsLines(other))}
    <code dir="auto" class="break-all whitespace-pre-wrap">{html}</code>
  {:else}
    {#each lines as line, index (index)}
      <FieldLine field={fieldKeyNamed(name)} {line} class="block break-words" />
    {/each}
  {/if}
{/snippet}

<!-- Inside the button that Cmd+Enter presses. It stays out of the button's name, as the cost
     does, and `aria-keyshortcuts` names the keys instead. -->
{#snippet shortcut()}
  <kbd aria-hidden="true" class="border-white/30 bg-transparent text-xs text-white/80">⌘↵</kbd>
{/snippet}

<section
  aria-label="Save"
  class="sticky bottom-0 flex flex-wrap items-center gap-2 rounded-t-xl border border-b-0 border-taupe-700 border-t-2 border-t-sky-500 bg-taupe-900 p-4 shadow-[0_-8px_24px_-6px_rgb(0_0_0/0.2)]"
>
  {#if saving.kind === 'reviewing'}
    <!-- Not once outdated, since Check and add adds too, and the outdated line says what changed. -->
    {#if heldNote === undefined}
      {#if !reviewOutdated}
        <p class="basis-full">
          Ready to add. Nothing goes into your deck until you click Add to deck.
        </p>
      {/if}
    {:else}
      <p class="basis-full">Saving changes these fields in Anki:</p>
      <dl class="max-h-[40vh] basis-full space-y-3 overflow-y-auto">
        {#each Object.entries(changes) as [name, after] (name)}
          <div>
            <dt class="font-medium">{fieldLabelNamed(name)}</dt>
            <dd class="rounded bg-red-950/40 px-2 py-1">
              <span class="text-taupe-400">Before:</span>
              {@render fieldValue(name, heldNote.fields[name] ?? '', after)}
            </dd>
            <dd class="mt-1 rounded bg-green-950/40 px-2 py-1">
              <span class="text-taupe-400">After:</span>
              {@render fieldValue(name, after, heldNote.fields[name] ?? '')}
            </dd>
          </div>
        {/each}
      </dl>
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
    {#if reviewOutdated}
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
      class="button-primary"
      disabled={cannotReview}
      title={blocker}
      aria-describedby={claudeReady ? checkCostId : undefined}
      aria-keyshortcuts={SHORTCUT}
      onclick={() => review({ withClaude: claudeReady })}
    >
      {claudeReady ? checkLabel : withoutCheckLabel}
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
        {withoutCheckLabel}
      </button>
    {/if}
    {#if checks}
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
      <button type="button" {@attach focus} onclick={onnextcard}>Next word</button>
    {:else if saving.kind === 'duplicate'}
      <!-- Not focused, so adding a second note with the same Hebrew always takes a click. -->
      <p role="alert" class="text-red-400">
        {saving.message}
        Click Add anyway if yours is a different word with the same spelling.
      </p>
      <button type="button" onclick={() => add({ allowDuplicate: true })}>Add anyway</button>
    {:else if saving.kind === 'stale'}
      <p role="alert" class="text-red-400">
        {saving.message}
        Click Load again to see Anki's version. It replaces your changes here.
      </p>
      <button type="button" onclick={loadAgain}>Load again</button>
    {:else if saving.kind === 'failed'}
      <p role="alert" class="text-red-400">{saving.message}</p>
    {:else if ankiBlocker === 'problem'}
      <p class="text-taupe-400">{ANKI_BLOCKERS.problem}</p>
    {:else if inputsBlocker !== undefined}
      <p class="text-taupe-400">{inputsBlocker}</p>
    {:else if blocker === NOTHING_CHANGED}
      <p class="text-taupe-400">{NOTHING_CHANGED}</p>
    {:else if heldNote !== undefined && Object.keys(changes).length > 0}
      <p class="text-taupe-400">
        Will change: {Object.keys(changes).map(fieldLabelNamed).join(', ')}
      </p>
    {/if}
  {/if}
</section>
