<script lang="ts">
import type { Guidance } from '#lib/field-help.ts';
import QuotedText from './QuotedText.svelte';

let {
  guidance,
  id,
}: {
  guidance: Guidance;
  // The summary's, for a field to be described by.
  id?: string;
} = $props();
</script>

<div class="hint space-y-1">
  {#if guidance.summary !== undefined}
    <p {id}><QuotedText text={guidance.summary} /></p>
  {/if}
  {#if guidance.example !== undefined}
    <details>
      <summary class="cursor-pointer">For example</summary>
      <p class="mt-1"><QuotedText text={guidance.example} /></p>
    </details>
  {/if}
</div>
