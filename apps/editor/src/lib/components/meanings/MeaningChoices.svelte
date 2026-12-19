<script lang="ts">
// The one box of meanings to choose from: Wiktionary's definitions, or Claude's meanings once it
// has answered, with pills to switch between them. Only one list shows at a time, and both check
// the same rows, so the section never offers two lists that act differently.
// Claude's answer lasts as long as this component, which `MeaningsSection` keys on the picked entry,
// so Undo and choose another, or another word, drops it along with what the entry filled.
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import {
  drawnFromDefinition,
  type VerbMeaningsAnswer,
  verbMeaningsAnswer,
  verbMeaningsBlocker,
  withProposedToggled,
} from '@anki-hebrew/card/ai/verb-meanings.ts';
import type { Meaning } from '@anki-hebrew/card/meanings.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import { accessAfterFailure, fetchVerbMeaningSuggestions } from '#lib/api/ai.ts';
import { errorDetails, errorMessage } from '#lib/api/http.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';
import CopyDetails from '../ui/CopyDetails.svelte';
import ClaudeVerbMeanings from './ClaudeVerbMeanings.svelte';
import WiktionaryMeanings from './WiktionaryMeanings.svelte';

let {
  meanings = $bindable(),
  wiktionary,
  claude,
  onclaudeoff,
}: {
  meanings: Meaning[];
  // The picked entry's word and definitions, while it has any.
  wiktionary: { word: string; definitions: readonly string[] } | undefined;
  // What Suggest meanings would ask Claude, for a verb while Claude is ready.
  claude: VerbMeaningsRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

type Status =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'empty' }
  | { kind: 'failed'; message: string; details: string | undefined };

let status = $state.raw<Status>({ kind: 'idle' });
// Claude's answer, with the word as it was asked about.
let answered = $state.raw<{ word: string; answer: VerbMeaningsAnswer }>();
let showing = $state<'claude' | 'wiktionary'>('claude');

const blocker = $derived(claude && verbMeaningsBlocker(claude));
// Claude's answer is shown only while Claude is still offered, as it isn't for another part of
// speech.
const offered = $derived(claude === undefined ? undefined : answered);
const shown = $derived.by(() => {
  if (offered !== undefined && (showing === 'claude' || wiktionary === undefined)) {
    return 'claude';
  }
  return wiktionary === undefined ? undefined : 'wiktionary';
});

function toggle(index: number) {
  if (answered === undefined) return;
  const toggled = withProposedToggled(meanings, answered.answer, index);
  answered = { ...answered, answer: toggled.answer };
  meanings = toggled.meanings;
}

async function ask() {
  if (claude === undefined || blocker !== undefined || status.kind === 'asking') return;
  const sent: VerbMeaningsRequest = $state.snapshot(claude);
  status = { kind: 'asking' };
  try {
    const { meanings: suggested } = await fetchVerbMeaningSuggestions(sent);
    status = suggested.length === 0 ? { kind: 'empty' } : { kind: 'idle' };
    if (suggested.length === 0) return;
    answered = {
      word: sent.pointed || sent.word,
      answer: verbMeaningsAnswer(sent.meanings, suggested),
    };
    showing = 'claude';
  } catch (error) {
    status = { kind: 'failed', message: errorMessage(error), details: errorDetails(error) };
    const off = accessAfterFailure(error);
    if (off !== undefined) onclaudeoff?.(off);
  }
}
</script>

{#snippet suggestButton()}
  {#if claude !== undefined}
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <ClaudeButton
        label="Suggest meanings with Claude"
        title="Claude writes short meanings for your card. Checking one fills an English meaning below."
        busy={status.kind === 'asking'}
        disabled={blocker !== undefined}
        describedBy="claude-meanings-status"
        onclick={ask}
      />
      <p id="claude-meanings-status" class="hint" aria-live="polite">
        {#if blocker !== undefined}
          {blocker}
        {:else if status.kind === 'asking'}
          Asking Claude…
        {:else if status.kind === 'failed'}
          <span class="text-red-400">Claude couldn't suggest meanings. {status.message}</span>
          {#if status.details !== undefined}
            <CopyDetails details={status.details} />
          {/if}
        {:else if status.kind === 'empty'}
          Claude had no meanings to suggest.
        {/if}
      </p>
    </div>
  {/if}
{/snippet}

{#snippet listPill(list: 'claude' | 'wiktionary', label: string)}
  <button
    type="button"
    class={[
      'chip text-sm',
      list === 'claude'
        ? 'aria-pressed:border-violet-700 aria-pressed:bg-violet-800 aria-pressed:text-white'
        : 'aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:text-white',
    ]}
    aria-pressed={shown === list}
    onclick={() => (showing = list)}
  >
    {label}
  </button>
{/snippet}

{#if shown === undefined}
  {@render suggestButton()}
{:else}
  <div
    class={[
      'grid gap-2 rounded-lg border px-4 py-3',
      shown === 'claude' ? 'border-violet-800 bg-violet-950/30' : 'border-sky-800 bg-sky-950/40',
    ]}
  >
    {#if offered !== undefined && wiktionary !== undefined}
      <fieldset class="flex flex-wrap gap-2">
        <legend class="sr-only">Meanings to choose from</legend>
        {@render listPill('claude', "Claude's meanings")}
        {@render listPill('wiktionary', "Wiktionary's meanings")}
      </fieldset>
    {/if}
    {#if shown === 'claude' && offered !== undefined}
      <ClaudeVerbMeanings
        word={offered.word}
        answer={offered.answer}
        {meanings}
        ontoggle={toggle}
      />
    {:else if wiktionary !== undefined}
      <WiktionaryMeanings
        word={wiktionary.word}
        definitions={wiktionary.definitions}
        drawn={wiktionary.definitions.map((_, index) =>
          offered === undefined ? [] : drawnFromDefinition(offered.answer, index),
        )}
        bind:meanings
      />
    {/if}
    <details class="hint">
      <summary class="cursor-pointer">How many?</summary>
      <p class="mt-1">
        Each meaning you check fills an English meaning below, where you can shorten it. A card with
        one or two meanings is easy to remember. Every extra meaning is more to recall at each
        review.
      </p>
    </details>
    {@render suggestButton()}
  </div>
{/if}
