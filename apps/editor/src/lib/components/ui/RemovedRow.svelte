<script lang="ts">
import type { Snippet } from 'svelte';
import LinkButton from './LinkButton.svelte';

let {
  label,
  onrestore,
  children,
}: {
  // Names the row Restore puts back.
  label: string;
  onrestore: () => void;
  // The row as Anki holds it.
  children: Snippet;
} = $props();
</script>

<!-- Edged like a cleared value in `ChangedFrom`, which the rows above it are marked with. -->
<p class="hint -ms-2.5 border-s-2 border-red-500 ps-2">
  Removed: {@render children()} ·
  <LinkButton aria-label="Restore {label}" onclick={onrestore}>Restore</LinkButton>
</p>
