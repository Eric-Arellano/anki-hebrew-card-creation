<script lang="ts">
import type { AnkiProblem, AnkiStatus } from '#lib/api/anki.ts';
import CopyDetails from '../ui/CopyDetails.svelte';

let {
  status,
  problem,
  onrecheck,
}: {
  // `undefined` while the check is in flight.
  status: AnkiStatus | undefined;
  problem: AnkiProblem | undefined;
  onrecheck: () => void;
} = $props();
</script>

{#if status !== undefined && problem !== undefined}
  <!-- The buttons wrap under the message in a narrow window, rather than squeezing it. -->
  <div
    class="flex basis-full flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg bg-red-950/60 px-4 py-2"
  >
    <p role="alert" class="min-w-64 flex-1">{problem.message}</p>
    <!-- `contents`, so details shown in place of Copy details take a line of the box's own. -->
    <div class="contents">
      {#if problem.details !== undefined}
        <CopyDetails details={problem.details} />
      {/if}
      <button type="button" class="text-sm" onclick={onrecheck}>Check again</button>
    </div>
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
