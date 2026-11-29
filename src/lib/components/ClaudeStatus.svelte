<script lang="ts">
import type { ClaudeAccess } from '#lib/api/ai.ts';

let { access }: { access: ClaudeAccess } = $props();
</script>

<!-- Said once, here, rather than on each thing that would ask Claude, which the editor hides. -->
{#if access.kind === 'noKey'}
  <p class="ml-auto flex items-center gap-2 text-sm text-neutral-400">
    <span aria-hidden="true" class="size-2 rounded-full bg-neutral-500"></span>
    <span>Claude is off until <code>ANTHROPIC_API_KEY</code> is set</span>
  </p>
{/if}
