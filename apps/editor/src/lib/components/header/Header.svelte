<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { AnkiProblem, AnkiStatus } from '#lib/anki/status.ts';
import ClaudeStatus from './ClaudeStatus.svelte';
import ConnectionStatus from './ConnectionStatus.svelte';

let {
  word,
  meanings,
  editing,
  claude,
  ankiStatus,
  ankiProblem,
  onrecheck,
  onnextcard,
}: {
  // The word being made, pointed once the draft has its niqqud, or blank before it is typed.
  word: string;
  meanings: readonly string[];
  // Whether the word is a note from Anki, rather than a new one.
  editing: boolean;
  claude: ClaudeAccess;
  // `undefined` while Anki is being checked.
  ankiStatus: AnkiStatus | undefined;
  ankiProblem: AnkiProblem | undefined;
  onrecheck: () => void;
  onnextcard?: () => void;
} = $props();

const titled = $derived(word.trim() !== '');
const label = $derived(editing ? 'Editing' : 'New word');
</script>

<!-- Once there is a word, it is the page's headline, and what the page does steps back above it. -->
<header class="flex flex-wrap items-center justify-between gap-4">
  <div class="flex flex-wrap items-center gap-x-6 gap-y-2">
    <hgroup class="grid gap-1">
      {#if titled}
        <h1 class="grid">
          <span class="text-xs font-semibold tracking-[0.2em] text-taupe-400 uppercase"
            >{label}</span
          >
          <bdi lang="he" class="text-5xl leading-tight font-normal text-taupe-50">{word}</bdi>
        </h1>
        {#if meanings.length > 0}
          <p class="text-lg text-taupe-400">{meanings.join('; ')}</p>
        {/if}
      {:else}
        <h1>{label}</h1>
      {/if}
    </hgroup>
    {#if editing}
      <button type="button" onclick={onnextcard}>Start a new word</button>
    {/if}
  </div>
  <ClaudeStatus access={claude} />
  <ConnectionStatus status={ankiStatus} problem={ankiProblem} {onrecheck} />
</header>
