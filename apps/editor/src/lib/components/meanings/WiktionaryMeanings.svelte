<script lang="ts">
// Wiktionary's definitions of the picked entry, each checked while some row holds it word for word.
// The rows stay the record: checking a definition fills a row, unchecking removes it, and a row
// edited after checking leaves its definition unchecked.
// *Rejected: filling a row for every definition, with or without a button, because לקחת gives eight
// rows, each asking for a preposition, and a newcomer keeps them all. A card with eight meanings is
// hard to recall, and it costs review time every day.*
import { holdsMeaning, type Meaning, withMeaningToggled } from '@anki-hebrew/card/meanings.ts';
import Checkbox from '../ui/Checkbox.svelte';

let {
  word,
  definitions,
  meanings = $bindable(),
}: {
  // Pointed where Wiktionary points it.
  word: string;
  definitions: readonly string[];
  meanings: Meaning[];
} = $props();
</script>

<fieldset class="grid gap-2 rounded-lg border border-sky-800 bg-sky-950/40 px-4 py-3">
  <legend class="float-left mb-1 w-full">
    Wiktionary's meanings of <bdi lang="he" class="text-lg">{word}</bdi>. Check the ones your card
    should teach.
  </legend>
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
  <details class="hint">
    <summary class="cursor-pointer">How many?</summary>
    <p class="mt-1">
      Each meaning you check fills an English meaning below, where you can shorten it. A card with
      one or two meanings is easy to remember. Every extra meaning is more to recall at each review.
    </p>
  </details>
</fieldset>
