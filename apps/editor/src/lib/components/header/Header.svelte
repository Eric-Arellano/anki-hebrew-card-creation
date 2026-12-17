<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { AnkiProblem, AnkiStatus } from '#lib/api/anki.ts';
import ClaudeStatus from './ClaudeStatus.svelte';
import ConnectionStatus from './ConnectionStatus.svelte';

let {
  editedWord,
  claude,
  ankiStatus,
  ankiProblem,
  onrecheck,
  onnextcard,
}: {
  // The word of the note being edited, or `undefined` for a new one.
  editedWord: string | undefined;
  claude: ClaudeAccess;
  // `undefined` while Anki is being checked.
  ankiStatus: AnkiStatus | undefined;
  ankiProblem: AnkiProblem | undefined;
  onrecheck: () => void;
  onnextcard?: () => void;
} = $props();
</script>

<header class="flex flex-wrap items-center justify-between gap-4">
  <div class="flex flex-wrap items-center gap-4">
    {#if editedWord === undefined}
      <h1>New word</h1>
    {:else}
      <h1>Editing <bdi lang="he">{editedWord}</bdi></h1>
      <button type="button" onclick={onnextcard}>Start a new word</button>
    {/if}
  </div>
  <ClaudeStatus access={claude} />
  <ConnectionStatus status={ankiStatus} problem={ankiProblem} {onrecheck} />
</header>
