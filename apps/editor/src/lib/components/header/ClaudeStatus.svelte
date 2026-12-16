<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';

let { access }: { access: ClaudeAccess } = $props();
</script>

<!-- Said once, here, rather than on each thing that would ask Claude, which the editor hides. -->
{#if access.kind === 'noKey'}
  <p class="ml-auto flex items-center gap-2 text-sm text-neutral-400">
    <span aria-hidden="true" class="size-2 rounded-full bg-neutral-500"></span>
    <span>Claude is off until <code>ANTHROPIC_API_KEY</code> is set</span>
  </p>
{:else if access.kind === 'spendLimit'}
  <!-- A status, because it appears mid-card, when a click finds the limit. -->
  <p role="status" class="ml-auto flex max-w-md items-center gap-2 text-sm text-amber-300">
    <span aria-hidden="true" class="size-2 shrink-0 rounded-full bg-amber-400"></span>
    <span>
      Claude is off: the Anthropic account reached its spend limit. Adding and saving still work.
      <a href="https://platform.claude.com/settings/spend-limits" target="_blank" rel="noreferrer"
        >Raise the limit</a
      >, then reload.
    </span>
  </p>
{/if}
