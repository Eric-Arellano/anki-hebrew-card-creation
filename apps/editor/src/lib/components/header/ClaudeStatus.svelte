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
  <!-- A status, because it appears mid-card, when a click finds the limit. Only a limit the account
       set can be raised: Anthropic sets the others. It grows from a narrow basis, so in a narrow
       window it shares a line with the Anki dot. -->
  <p
    role="status"
    class="ml-auto flex max-w-md min-w-0 grow basis-64 items-center gap-2 text-sm text-amber-300"
  >
    <span aria-hidden="true" class="size-2 shrink-0 rounded-full bg-amber-400"></span>
    <span>
      {#if access.limit === 'own'}
        Claude is off: the Anthropic account reached its spend limit. Adding and saving still work.
        <a href="https://platform.claude.com/settings/spend-limits" target="_blank" rel="noreferrer"
          >Raise the limit</a
        >, then reload.
      {:else if access.limit === 'tier'}
        Claude is off: the Anthropic account spent all its tier allows this month. Adding and saving
        still work. Claude is back next month.
      {:else}
        Claude is off: the Anthropic account reached the spend limit of its contract with Anthropic.
        Adding and saving still work.
      {/if}
    </span>
  </p>
{/if}
