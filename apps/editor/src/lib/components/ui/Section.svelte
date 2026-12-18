<script lang="ts">
import type { Snippet } from 'svelte';

let {
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: Snippet;
  children: Snippet;
} = $props();

const id = $props.id();
</script>

<section
  aria-labelledby="{id}-title"
  class="space-y-4 rounded-xl bg-taupe-900 p-5 shadow-lg shadow-black/20 ring-1 ring-white/5"
>
  <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
    <div class="space-y-1">
      <h2 id="{id}-title">{title}</h2>
      {#if description !== undefined}
        <p class="hint">{description}</p>
      {/if}
    </div>
    {#if actions !== undefined}
      <div class="flex flex-wrap items-center gap-2">{@render actions()}</div>
    {/if}
  </div>
  {@render children()}
</section>
