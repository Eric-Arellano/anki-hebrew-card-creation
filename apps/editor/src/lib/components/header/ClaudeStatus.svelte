<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { CLAUDE_CALL_COST } from '#lib/claude-cost.ts';

let { access }: { access: ClaudeAccess } = $props();
</script>

<!-- Said once, here, rather than on each thing that would ask Claude, which the editor hides. -->
{#if access.kind === 'noKey'}
  <p class="ml-auto flex items-center gap-2 text-sm text-taupe-400">
    <span aria-hidden="true" class="size-2 rounded-full bg-taupe-500"></span>
    <!-- An offer, not a fault: the README says how to set the key. -->
    <span>
      Claude is off. Claude could suggest hints and check each word, for {CLAUDE_CALL_COST} a click.
    </span>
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
        Claude is off because the Anthropic account reached its spend limit. Adding and saving still
        work.
        <a href="https://platform.claude.com/settings/spend-limits" target="_blank" rel="noreferrer"
          >Raise the limit</a
        >, then reload.
      {:else if access.limit === 'tier'}
        Claude is off because the Anthropic account used up this month's allowance. Adding and
        saving still work, and Claude is back next month.
      {:else}
        Claude is off because the Anthropic account reached the spend limit in its contract. Adding
        and saving still work.
      {/if}
    </span>
  </p>
{/if}
