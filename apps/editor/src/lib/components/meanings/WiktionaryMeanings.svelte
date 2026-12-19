<script lang="ts">
// Wiktionary's definitions of the picked entry, each checked while some row holds it word for word,
// or holds one of Claude's meanings drawn from it. The rows stay the record: checking a definition
// fills a row, unchecking removes it, and a row edited after checking leaves its definition
// unchecked.
// *Rejected: filling a row for every definition, with or without a button, because לקחת gives eight
// rows, each asking for a preposition, and a newcomer keeps them all. A card with eight meanings is
// hard to recall, and it costs review time every day.*
import {
  holdsDefinition,
  type Meaning,
  withDefinitionToggled,
} from '@anki-hebrew/card/meanings.ts';
import Checkbox from '../ui/Checkbox.svelte';

let {
  word,
  definitions,
  drawn,
  meanings = $bindable(),
}: {
  // Pointed where Wiktionary points it.
  word: string;
  definitions: readonly string[];
  // The English of Claude's meanings drawn from each definition, by index.
  drawn: readonly (readonly string[])[];
  meanings: Meaning[];
} = $props();
</script>

<fieldset class="grid gap-2">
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
            () => holdsDefinition(meanings, definition, drawn[index] ?? []),
            () => (meanings = withDefinitionToggled(meanings, definition, drawn[index] ?? []))
          }
        />
      </li>
    {/each}
  </ul>
</fieldset>
