<script lang="ts">
import type { RecordingCaution } from '@anki-hebrew/card/checks/recording.ts';

let {
  caution,
  attached,
}: {
  caution: RecordingCaution;
  // Whether the recording is in the box already, rather than offered.
  attached: boolean;
} = $props();

const orList = new Intl.ListFormat('en', { type: 'disjunction' });
</script>

{#snippet choices(words: string[])}
  {#each orList.formatToParts(words) as part, index (index)}
    {#if part.type === 'element'}
      <bdi lang="he">{part.value}</bdi>
    {:else}
      {part.value}
    {/if}
  {/each}
{/snippet}

<p class="hint">
  {#if caution.listenFor === undefined}
    {attached ? 'The' : 'A'} recording could say {@render choices(caution.others)}.
    {attached ? 'Check that the recording says' : 'Attach one that says'} the word you mean.
  {:else}
    {attached ? 'Check that the recording says' : 'Attach a recording that says'}
    <bdi lang="he">{caution.listenFor}</bdi>, not {@render choices(caution.others)}.
  {/if}
</p>
