<script lang="ts">
import type { HTMLButtonAttributes } from 'svelte/elements';

let { children, ...attributes }: Omit<HTMLButtonAttributes, 'type' | 'class'> = $props();
</script>

<!-- A button that sits in a line of text, so it looks like a link there. -->
<button type="button" class="link border-0 bg-transparent p-0 hover:bg-transparent" {...attributes}>
  {@render children?.()}
</button>
