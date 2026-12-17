<script lang="ts">
import { ENGLISH_FIELDS, type FieldKey } from '@anki-hebrew/anki/note-type.ts';

let {
  field,
  line,
  class: className,
}: {
  // Which field `line` is from, which says what direction it reads in.
  field: FieldKey | undefined;
  line: string;
  class?: string;
} = $props();

// Spaced in a value, since the markup's own whitespace around it collapses or trims away.
const SEPARATOR = ' — ';
</script>

<!-- Isolated, so a Hebrew word at the end of one line never pulls in what follows it. -->
{#if field === 'examples'}
  <!-- Each side of an example's ` — ` isolated, so its English stays after its Hebrew. -->
  <bdi dir="ltr" class={className}>
    {#each line.split(/ [-–—] /) as part, index (index)}
      {#if index > 0}
        {SEPARATOR}
      {/if}
      <bdi>{part}</bdi>
    {/each}
  </bdi>
{:else}
  <bdi dir={field !== undefined && ENGLISH_FIELDS.has(field) ? 'ltr' : 'auto'} class={className}>
    {line}
  </bdi>
{/if}
