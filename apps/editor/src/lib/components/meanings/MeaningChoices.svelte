<script lang="ts">
// The one box of meanings to choose from: Wiktionary's definitions of the picked entry, until
// Claude answers. Then Claude's meanings, followed by the definitions none of them is drawn from,
// so each of Wiktionary's lines shows in one place, and each checkbox checks only its own words.
// Claude's answer lasts as long as this component, which `MeaningsSection` keys on the picked entry,
// so Undo and choose another, or another word, drops it along with what the entry filled.
// *Rejected: pills switching between Claude's list and Wiktionary's whole list, a definition
// checked while a row held a Claude meaning drawn from it, because the two lists don't line up. In
// trials Claude merged פגש's three “To meet” definitions into one meaning, and split שחק's “to play”
// into three by preposition, so checking one line checked another.*
// *Rejected: a How many? fold under the list, advising one or two meanings, because it was noise
// on every card, and checking a line shows at once what it does.*
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import {
  definitionsLeftOut,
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

const blocker = $derived(claude && verbMeaningsBlocker(claude));
// Claude's answer is shown only while Claude is still offered, as it isn't for another part of
// speech.
const offered = $derived(claude === undefined ? undefined : answered);
const leftOut = $derived(
  offered === undefined || wiktionary === undefined
    ? []
    : definitionsLeftOut(offered.answer, wiktionary.definitions),
);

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
  } catch (error) {
    status = { kind: 'failed', message: errorMessage(error), details: errorDetails(error) };
    const off = accessAfterFailure(error);
    if (off !== undefined) onclaudeoff?.(off);
  }
}
</script>

{#snippet suggestButton()}
  <!-- Only until Claude answers, since asking again about the same entry gives much the same list.
  *Rejected: offering it again once a row holds English Claude hasn't seen, because shortening one
  of Claude's lines would bring it back, and the box would grow above the row being typed in.* -->
  {#if claude !== undefined && answered === undefined}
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

{#if offered === undefined && wiktionary === undefined}
  {@render suggestButton()}
{:else}
  <div
    class={[
      'grid gap-2 rounded-lg border px-4 py-3',
      offered === undefined ? 'border-sky-800 bg-sky-950/40' : 'border-violet-800 bg-violet-950/30',
    ]}
  >
    {#if offered !== undefined}
      <ClaudeVerbMeanings
        word={offered.word}
        answer={offered.answer}
        {meanings}
        ontoggle={toggle}
      />
      {#if leftOut.length > 0}
        <div class="mt-1 border-t border-violet-800/60 pt-3">
          <WiktionaryMeanings definitions={leftOut} bind:meanings>
            {#snippet legend()}
              <span class="hint">Wiktionary's meanings Claude left out</span>
            {/snippet}
          </WiktionaryMeanings>
        </div>
      {/if}
    {:else if wiktionary !== undefined}
      {@const word = wiktionary.word}
      <WiktionaryMeanings definitions={wiktionary.definitions} bind:meanings>
        {#snippet legend()}
          Wiktionary's meanings of <bdi lang="he" class="text-lg">{word}</bdi>. Check the ones your
          card should teach.
        {/snippet}
      </WiktionaryMeanings>
    {/if}
    {@render suggestButton()}
  </div>
{/if}
