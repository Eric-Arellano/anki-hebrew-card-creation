<script lang="ts">
// Wiktionary's definitions of the picked entry, or those Claude left out, each checked while some
// row holds it word for word. The rows stay the record: checking a definition fills a row,
// unchecking removes it, and a row edited after checking leaves its definition unchecked.
// *Rejected: filling a row for every definition, with or without a button, because לקחת gives eight
// rows, each asking for a preposition, and a newcomer keeps them all. A card with eight meanings is
// hard to recall, and it costs review time every day.*
// *Rejected: a How many? fold under the list, advising one or two meanings, because it was noise
// on every card, and checking a line shows at once what it does.*
import { holdsMeaning, type Meaning, withMeaningToggled } from '@anki-hebrew/card/meanings.ts';
import type { Snippet } from 'svelte';
import Checkbox from '../ui/Checkbox.svelte';

let {
  legend,
  definitions,
  meanings = $bindable(),
}: {
  legend: Snippet;
  definitions: readonly string[];
  meanings: Meaning[];
} = $props();
</script>

<fieldset class="grid gap-2">
  <legend class="float-left mb-1 w-full">{@render legend()}</legend>
  <!-- Keyed by index, since an entry can repeat a definition. -->
  <ul class="grid gap-1.5">
    {#each definitions as definition, index (index)}
      <li lang="en">
        <Checkbox
          label={definition}
          bind:checked={
            () => holdsMeaning(meanings, definition),
            () => (meanings = withMeaningToggled(meanings, definition))
          }
        />
      </li>
    {/each}
  </ul>
</fieldset>
