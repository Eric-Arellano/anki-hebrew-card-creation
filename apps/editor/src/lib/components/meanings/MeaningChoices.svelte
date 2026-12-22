<script lang="ts">
// The box of meanings to choose from: Wiktionary's definitions of the picked entry.
// *Rejected: a How many? fold under the list, advising one or two meanings, because it was noise
// on every card, and checking a line shows at once what it does.*
import type { MeaningLine } from '@anki-hebrew/card/meanings.ts';
import WiktionaryMeanings from './WiktionaryMeanings.svelte';

let {
  meanings = $bindable(),
  word,
}: {
  meanings: MeaningLine[];
  // The picked entry's, pointed where Wiktionary points it.
  word: string;
} = $props();
</script>

<div class="grid gap-2 rounded-lg border border-sky-800 bg-sky-950/40 px-4 py-3">
  <WiktionaryMeanings bind:meanings>
    {#snippet legend()}
      Wiktionary's meanings of <bdi lang="he" class="text-lg">{word}</bdi>. Check the ones your card
      should teach.
    {/snippet}
  </WiktionaryMeanings>
</div>
