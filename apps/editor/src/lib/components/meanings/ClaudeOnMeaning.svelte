<script lang="ts">
import { type PrepositionNote, prepositionLabel } from '@anki-hebrew/card/meanings.ts';

let {
  definitions,
  note,
}: {
  // Wiktionary's, which Claude reworded, or combined where there are several.
  definitions: readonly string[];
  note: PrepositionNote | undefined;
} = $props();
</script>

<!-- Wiktionary's words are isolated, since a definition can quote Hebrew. -->
{#if definitions.length > 1}
  <div class="hint">
    <p>Combines {definitions.length} of Wiktionary’s meanings:</p>
    <ul class="list-disc ps-5">
      {#each definitions as definition (definition)}
        <li><bdi lang="en">{definition}</bdi></li>
      {/each}
    </ul>
  </div>
{:else if definitions.length === 1}
  <p class="hint">Wiktionary: “<bdi lang="en">{definitions[0]}</bdi>”</p>
{/if}
{#if note !== undefined}
  <p class="hint">
    {#if note.instead !== undefined}
      Claude would choose “<bdi lang={note.instead === 'none' ? 'en' : 'he'}
        >{prepositionLabel(note.instead)}</bdi
      >”.
    {/if}
    {note.text}
  </p>
{/if}
