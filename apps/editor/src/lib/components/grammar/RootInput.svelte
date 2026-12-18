<script lang="ts">
import { inputId } from '#lib/input-ids.ts';
import { formatRoot } from '@anki-hebrew/hebrew/root.ts';
import TextInput from '../ui/TextInput.svelte';

let {
  root = $bindable(),
  held,
  choices,
}: {
  root: string;
  held: string | undefined;
  choices: readonly string[] | undefined;
} = $props();

const formattedRoot = $derived(formatRoot(root));
</script>

<div class="grid content-start gap-1">
  <TextInput
    id={inputId('root')}
    label="Root, like דבר or ד.ב.ר"
    lang="he"
    required={false}
    {choices}
    {held}
    bind:value={root}
  />
  {#if root.trim() !== ''}
    <p class="hint" aria-live="polite">
      {#if formattedRoot === undefined}
        Type only the root's Hebrew letters, without niqqud.
      {:else}
        Saved as <bdi lang="he">{formattedRoot}</bdi>.
      {/if}
    </p>
  {/if}
</div>
