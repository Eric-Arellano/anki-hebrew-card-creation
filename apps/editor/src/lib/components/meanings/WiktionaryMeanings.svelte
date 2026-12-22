<script lang="ts">
// Wiktionary's definitions of the picked entry, each checked while its line is on the card.
// *Rejected: filling a row for every definition, with or without a button, because לקחת gives eight
// rows, each asking for a preposition, and a newcomer keeps them all. A card with eight meanings is
// hard to recall, and it costs review time every day.*
import {
  isOffered,
  type MeaningLine,
  type OfferedLine,
  withLineChecked,
  withLineOffCard,
} from '@anki-hebrew/card/meanings.ts';
import type { Snippet } from 'svelte';
import Checkbox from '../ui/Checkbox.svelte';

let {
  legend,
  meanings = $bindable(),
}: {
  legend: Snippet;
  meanings: MeaningLine[];
} = $props();

function toggle(line: OfferedLine, checked: boolean) {
  meanings = (checked ? withLineChecked : withLineOffCard)(meanings, line);
}
</script>

<fieldset class="grid gap-2">
  <legend class="float-left mb-1 w-full">{@render legend()}</legend>
  <!-- Keyed by definition, since checking a line replaces it, and the checkbox keeps its focus. -->
  <ul class="grid gap-1.5">
    {#each meanings.filter(isOffered) as line (line.definition)}
      <li lang="en">
        <Checkbox
          label={line.definition}
          bind:checked={() => line.checked, (checked) => toggle(line, checked)}
        />
      </li>
    {/each}
  </ul>
</fieldset>
