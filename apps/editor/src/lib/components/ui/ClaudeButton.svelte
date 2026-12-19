<script lang="ts">
import ClaudeCost from './ClaudeCost.svelte';

let {
  label,
  title,
  busy,
  disabled,
  describedBy,
  onclick,
}: {
  label: string;
  // What a click does, in a tooltip rather than on every card.
  title: string;
  /** While Claude is answering, which also disables the button. */
  busy: boolean;
  disabled: boolean;
  /** The id of the status line under the button. */
  describedBy: string;
  onclick: () => void;
} = $props();

const costId = $props.id();
</script>

<button
  type="button"
  class="inline-flex items-center gap-2 border-violet-700 text-left bg-violet-950/40 text-violet-300 hover:bg-violet-900/50"
  disabled={disabled || busy}
  aria-busy={busy}
  {title}
  aria-describedby="{costId} {describedBy}"
  {onclick}
>
  {#if busy}
    <span
      class="size-4 animate-spin rounded-full border-2 border-violet-900 border-t-violet-400"
      aria-hidden="true"
    ></span>
  {/if}
  {label}
  <ClaudeCost id={costId} />
</button>
