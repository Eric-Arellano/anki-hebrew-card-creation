<script lang="ts">
// Claude's meanings, each checked while some row holds its English and preposition. Checking one
// that Claude drew from a row takes that row's place, by the rule in
// `@anki-hebrew/card/ai/verb-meanings.ts`, so the tag names the row it replaces.
import {
  holdsProposed,
  type VerbMeaningChange,
  type VerbMeaningsAnswer,
} from '@anki-hebrew/card/ai/verb-meanings.ts';
import { type Meaning, prepositionLabel } from '@anki-hebrew/card/meanings.ts';
import Checkbox from '../ui/Checkbox.svelte';

let {
  word,
  answer,
  meanings,
  ontoggle,
}: {
  // As Claude was asked about it, pointed where the human pointed it.
  word: string;
  answer: VerbMeaningsAnswer;
  meanings: readonly Meaning[];
  ontoggle: (index: number) => void;
} = $props();
</script>

{#snippet changeTag(change: VerbMeaningChange)}
  <!-- The human's own words and choice are isolated, since either may be in the other script. -->
  {#if change.kind === 'reworded'}
    <span class="hint">Instead of your “<bdi lang="en">{change.original}</bdi>”</span>
  {:else if change.kind === 'newPreposition' && change.replaced !== undefined}
    <span class="hint">You chose <bdi lang="he">{prepositionLabel(change.replaced)}</bdi></span>
  {/if}
{/snippet}

<fieldset class="grid gap-2">
  <legend class="float-left mb-1 w-full">
    Claude's meanings of <bdi lang="he" class="text-lg">{word}</bdi>. Check the ones your card
    should teach.
  </legend>
  <ul class="grid gap-1.5">
    {#each answer.proposed as meaning, index (index)}
      <li class="grid gap-0.5">
        {#snippet line()}
          <span class="flex flex-wrap items-baseline gap-x-2">
            <span lang="en">{meaning.english}</span>
            <bdi lang="he" class="chip px-2 py-0 text-lg"
              >{prepositionLabel(meaning.preposition)}</bdi
            >
            {@render changeTag(meaning.change)}
          </span>
        {/snippet}
        <Checkbox
          label={line}
          bind:checked={() => holdsProposed(meanings, meaning), () => ontoggle(index)}
        />
        {#if meaning.note !== undefined}
          <p class="hint ps-7">{meaning.note}</p>
        {/if}
      </li>
    {/each}
  </ul>
</fieldset>
