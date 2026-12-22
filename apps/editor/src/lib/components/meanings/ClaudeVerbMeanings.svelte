<script module lang="ts">
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { ProposedVerbMeaning } from '@anki-hebrew/card/ai/verb-meanings.ts';

/** Claude's answer about a verb's meanings. */
export type VerbMeaningsProposal = {
  /** The request as sent, to tell when the inputs have moved on from it. */
  asked: VerbMeaningsRequest;
  /** Each one's `fromRowIndex` points into the meanings of `asked`. */
  proposed: ProposedVerbMeaning[];
};
</script>

<script lang="ts">
import { type Meaning, prepositionLabel } from '@anki-hebrew/card/meanings.ts';
import {
  changesAnyMeaning,
  type VerbMeaningChange,
  verbMeaningsAfterUse,
} from '@anki-hebrew/card/ai/verb-meanings.ts';
import Checkbox from '../ui/Checkbox.svelte';

let {
  proposal,
  request,
  onuse,
  ondismiss,
}: {
  proposal: VerbMeaningsProposal;
  // What Claude would be asked about now.
  request: VerbMeaningsRequest;
  onuse: (meanings: Meaning[]) => void;
  ondismiss: () => void;
} = $props();

/** The indices of the proposed meanings the human unchecked. */
let skipped: number[] = $state.raw([]);

/** Its meanings point at ones the human has since changed, so it can't be used as it stands. */
const stale = $derived(JSON.stringify(proposal.asked) !== JSON.stringify(request));
const offersChanges = $derived(changesAnyMeaning(proposal.proposed));
const meaningsIfUsed = $derived(
  verbMeaningsAfterUse(proposal.asked.meanings, proposal.proposed, skipped),
);
const changesAnything = $derived(
  JSON.stringify(meaningsIfUsed) !== JSON.stringify(proposal.asked.meanings),
);

function toggle(index: number, taken: boolean) {
  skipped = taken ? skipped.filter((each) => each !== index) : [...skipped, index];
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

<section
  class="grid gap-3 rounded-lg border border-violet-800 bg-violet-950/20 p-3"
  aria-label="Claude’s meanings"
>
  <ul class="grid gap-3">
    {#each proposal.proposed as meaning, index (meaning)}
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
        {#if meaning.note !== undefined}
          <p class="hint ps-7">{meaning.note}</p>
        {/if}
      </li>
    {/each}
  </ul>
  {#if offersChanges}
    <p class="hint">
      The “Use these” button takes only the checked meanings.
      {#if proposal.asked.meanings.length > 0}
        Each meaning of yours stays as you wrote it unless you check a change to it.
      {/if}
    </p>
    {#if stale}
      <p class="text-sm text-amber-400" aria-live="polite">
        You changed the meanings since Claude answered. Click “Suggest meanings with Claude” to ask
        again.
      </p>
    {/if}
  {/if}
  <div class="flex flex-wrap gap-2">
    {#if offersChanges}
      <button
        type="button"
        class="button-primary"
        disabled={stale || !changesAnything}
        onclick={() => onuse(meaningsIfUsed)}
      >
        Use these
      </button>
    {/if}
    <button type="button" onclick={ondismiss}>Dismiss</button>
  </div>
</section>
