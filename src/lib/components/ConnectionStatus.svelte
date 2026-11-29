<script lang="ts">
import type { AnkiStatus } from '#lib/api/anki.ts';

let {
  status,
  problem,
  onrecheck,
}: {
  // `undefined` while the check is in flight.
  status: AnkiStatus | undefined;
  problem: string | undefined;
  onrecheck: () => void;
} = $props();
</script>

{#if status !== undefined && problem !== undefined}
  <div
    class="flex basis-full items-center justify-between gap-4 rounded-lg bg-red-950/60 px-4 py-2"
  >
    <p role="alert">{problem}</p>
    <button type="button" class="text-sm" onclick={onrecheck}>Check again</button>
  </div>
{:else if status === undefined}
  <p class="flex items-center gap-2 text-sm text-neutral-400">
    <span aria-hidden="true" class="size-2 rounded-full bg-neutral-500"></span>
    Checking Anki…
  </p>
{:else}
  <!-- Only the dot, since it shows on every card and says nothing new once connected. -->
  <p title="Connected to Anki" class="flex items-center">
    <span aria-hidden="true" class="size-2 rounded-full bg-green-500"></span>
    <span class="sr-only">Connected to Anki</span>
  </p>
{/if}
