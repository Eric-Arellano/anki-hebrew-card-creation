<script lang="ts">
import { type Held, textChange } from '@anki-hebrew/card/changed-from.ts';
import {
  PREPOSITION_CHOICES,
  type PrepositionChoice,
  prepositionLabel,
} from '@anki-hebrew/card/meanings/line.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';

let {
  id,
  label,
  value = $bindable(),
  held,
  suggested,
  required,
}: {
  // On the first select that needs a choice, which the save bar can name, from `inputId`.
  id?: string;
  label: string;
  // `undefined` until the human chooses, so nothing is chosen for them.
  value: PrepositionChoice | undefined;
  // '' when unchosen.
  held: Held<PrepositionChoice | ''>;
  // From the dictionary, marked but never chosen.
  suggested: readonly GovernedPreposition[];
  required: boolean;
} = $props();

const others = $derived(
  PREPOSITION_CHOICES.filter((choice) => !suggested.some((each) => each === choice)),
);

// Compared by label, which is what the marker shows.
const change = $derived(
  held === undefined ? undefined : textChange(labelOf(held), labelOf(value ?? '')),
);

function labelOf(choice: PrepositionChoice | ''): string {
  return choice === '' ? '' : prepositionLabel(choice);
}

// The blank option is unchosen, and choosing it is how a choice is cleared.
function setValue(chosen: PrepositionChoice | '') {
  value = chosen === '' ? undefined : chosen;
}
</script>

{#snippet option(choice: PrepositionChoice)}
  <option value={choice} lang={choice === 'none' ? 'en' : 'he'}>{prepositionLabel(choice)}</option>
{/snippet}

<!-- A fixed width, so the selects line up down the rows, and a marker's line wraps under its select
     rather than widening it. -->
<div class="w-36 shrink-0">
  <ChangedFrom
    {label}
    lang="he"
    {change}
    onrestore={() => (value = held === '' ? undefined : held)}
  >
    <!-- "Choose…" at the body's size, since it asks rather than answers, and a preposition at the
         Hebrew size. Both keep the height of the English input beside them. -->
    <select
      {id}
      class={['h-10.5 w-full', value === undefined ? 'text-base' : 'text-2xl']}
      aria-label={label}
      {required}
      bind:value={() => value ?? '', setValue}
    >
      <option value="">Choose…</option>
      <!-- Wiktionary's suggestions are grouped, not tagged in their text, so a closed select still
         shows only the preposition. -->
      {#if suggested.length > 0}
        <optgroup label="Wiktionary suggests">
          {#each suggested as choice (choice)}
            {@render option(choice)}
          {/each}
        </optgroup>
        <optgroup label="Others">
          {#each others as choice (choice)}
            {@render option(choice)}
          {/each}
        </optgroup>
      {:else}
        {#each others as choice (choice)}
          {@render option(choice)}
        {/each}
      {/if}
    </select>
  </ChangedFrom>
</div>
