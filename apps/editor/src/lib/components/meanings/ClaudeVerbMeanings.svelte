<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import { accessAfterFailure, fetchVerbMeaningSuggestions } from '#lib/api/ai.ts';
import { errorDetails, errorMessage } from '#lib/api/http.ts';
import { type Meaning, prepositionLabel } from '@anki-hebrew/card/meanings.ts';
import {
  changesAnyMeaning,
  type ProposedVerbMeaning,
  proposedVerbMeanings,
  type VerbMeaningChange,
  verbMeaningsAfterUse,
  verbMeaningsBlocker,
} from '@anki-hebrew/card/ai/verb-meanings.ts';
import Checkbox from '../ui/Checkbox.svelte';
import ClaudeButton from '../ui/ClaudeButton.svelte';
import CopyDetails from '../ui/CopyDetails.svelte';

let {
  request,
  onuse,
  onclaudeoff,
}: {
  /** What Claude is asked about, as the inputs hold it now. */
  request: VerbMeaningsRequest;
  onuse: (meanings: Meaning[]) => void;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

type Status =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'notice'; message: string }
  | { kind: 'failed'; message: string; details: string | undefined }
  | {
      kind: 'proposed';
      /** The request as sent, to tell when the inputs have moved on from it. */
      askedJson: string;
      /** The meanings as sent, which each proposed meaning's `fromIndex` points into. */
      askedMeanings: Meaning[];
      proposed: ProposedVerbMeaning[];
    };

let status = $state.raw<Status>({ kind: 'idle' });
/** The indices of the proposed meanings the human unchecked. */
let skipped: number[] = $state.raw([]);

const blocker = $derived(verbMeaningsBlocker(request));
/** Its meanings point at ones the human has since changed, so it can't be used as it stands. */
const stale = $derived(status.kind === 'proposed' && status.askedJson !== JSON.stringify(request));
const offersChanges = $derived(status.kind === 'proposed' && changesAnyMeaning(status.proposed));
const meaningsIfUsed = $derived(
  status.kind === 'proposed'
    ? verbMeaningsAfterUse(status.askedMeanings, status.proposed, skipped)
    : [],
);
const changesAnything = $derived(
  status.kind === 'proposed' &&
    JSON.stringify(meaningsIfUsed) !== JSON.stringify(status.askedMeanings),
);

function toggle(index: number, taken: boolean) {
  skipped = taken ? skipped.filter((each) => each !== index) : [...skipped, index];
}

async function ask() {
  if (blocker !== undefined || status.kind === 'asking') return;
  const askedJson = JSON.stringify(request);
  const sent: VerbMeaningsRequest = JSON.parse(askedJson);
  status = { kind: 'asking' };
  try {
    const { meanings } = await fetchVerbMeaningSuggestions(sent);
    if (JSON.stringify(request) !== askedJson) {
      status = {
        kind: 'notice',
        message:
          'You changed the meanings while Claude was answering. ' +
          'Click “Suggest meanings with Claude” to ask about the new ones.',
      };
      return;
    }
    const proposed = proposedVerbMeanings(sent.meanings, meanings);
    // A note on a meaning Claude kept is still worth reading: it is where Claude names another
    // preposition that fits as well as the human's.
    if (!changesAnyMeaning(proposed) && proposed.every(({ note }) => note === undefined)) {
      status = {
        kind: 'notice',
        message:
          proposed.length === 0
            ? 'Claude had no meanings to suggest.'
            : 'Claude would keep the meanings and prepositions as they are.',
      };
      return;
    }
    skipped = [];
    status = { kind: 'proposed', askedJson, askedMeanings: sent.meanings, proposed };
  } catch (error) {
    status = { kind: 'failed', message: errorMessage(error), details: errorDetails(error) };
    const off = accessAfterFailure(error);
    if (off !== undefined) onclaudeoff?.(off);
  }
}

function use() {
  onuse(meaningsIfUsed);
  status = {
    kind: 'notice',
    message: 'Claude’s meanings are now in Meanings, above. You can edit them like your own.',
  };
}
</script>

{#snippet changeTag(change: VerbMeaningChange)}
  <!-- The human's own words and choice are isolated, since either may be in the other script. -->
  <span class="text-sm text-violet-300">
    {#if change.kind === 'unchanged'}
      Unchanged
    {:else if change.kind === 'newPreposition' && change.replaced !== undefined}
      You chose <bdi lang="he">{prepositionLabel(change.replaced)}</bdi>
    {:else if change.kind === 'newPreposition'}
      Your meaning
    {:else if change.kind === 'reworded'}
      From your “<bdi lang="en">{change.original}</bdi>”
    {:else}
      Added
    {/if}
  </span>
{/snippet}

<div class="grid gap-2">
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
    <ClaudeButton
      label="Suggest meanings with Claude"
      title="Claude drafts each meaning with its preposition. You check each one before using it."
      busy={status.kind === 'asking'}
      disabled={blocker !== undefined}
      describedBy="verb-meanings-status"
      onclick={ask}
    />
    <p id="verb-meanings-status" class="hint" aria-live="polite">
      {#if blocker !== undefined}
        {blocker}
      {:else if status.kind === 'asking'}
        Asking Claude…
      {:else if status.kind === 'failed'}
        <span class="text-red-400">Claude couldn't suggest meanings. {status.message}</span>
        {#if status.details !== undefined}
          <CopyDetails details={status.details} />
        {/if}
      {:else if status.kind === 'notice'}
        {status.message}
      {:else if status.kind === 'proposed' && !offersChanges}
        Claude would keep your meanings and prepositions as they are, and left a note below.
      {/if}
    </p>
  </div>
  {#if status.kind === 'proposed'}
    <section
      class="grid gap-3 rounded-lg border border-violet-800 bg-violet-950/20 p-3"
      aria-label="Claude’s meanings"
    >
      <ul class="grid gap-3">
        {#each status.proposed as meaning, index (meaning)}
          <li class="grid gap-1">
            {#snippet line()}
              <span class="flex flex-wrap items-baseline gap-x-2">
                <span lang="en">{meaning.english}</span>
                <bdi lang="he" class="chip px-2 py-0 text-lg"
                  >{prepositionLabel(meaning.preposition)}</bdi
                >
                {@render changeTag(meaning.change)}
              </span>
            {/snippet}
            {#if meaning.change.kind === 'unchanged'}
              <!-- Nothing to take, so nothing to check: the box's width keeps it in line. -->
              <span class="flex items-center gap-2 text-taupe-400">
                <span class="w-5 shrink-0" aria-hidden="true"></span>
                {@render line()}
              </span>
            {:else}
              <Checkbox
                label={line}
                bind:checked={() => !skipped.includes(index), (taken) => toggle(index, taken)}
              />
            {/if}
            {#if meaning.usage !== undefined}
              <p class="ps-7"><bdi lang="he">{meaning.usage}</bdi></p>
            {/if}
            {#if meaning.note !== undefined}
              <p class="hint ps-7">{meaning.note}</p>
            {/if}
          </li>
        {/each}
      </ul>
      {#if offersChanges}
        <p class="hint">
          The “Use these” button takes only the checked meanings.
          {#if status.askedMeanings.length > 0}
            Each meaning of yours stays as you wrote it unless you check a change to it.
          {/if}
        </p>
        {#if stale}
          <p class="text-sm text-amber-400" aria-live="polite">
            You changed the meanings since Claude answered. Click “Suggest meanings with Claude” to
            ask again.
          </p>
        {/if}
      {/if}
      <div class="flex flex-wrap gap-2">
        {#if offersChanges}
          <button
            type="button"
            class="button-primary"
            disabled={stale || !changesAnything}
            onclick={use}
          >
            Use these
          </button>
        {/if}
        <button type="button" onclick={() => (status = { kind: 'idle' })}>Dismiss</button>
      </div>
    </section>
  {/if}
</div>
