<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import {
  SUGGESTED_HINTS,
  type SuggestRequest,
  type Suggestions,
} from '@anki-hebrew/card/ai/requests.ts';
import { accessAfterFailure, askForSuggestions } from '#lib/ai/ask.ts';
import { errorDetails, errorMessage } from '#lib/api/http.ts';
import type { Example } from '@anki-hebrew/card/examples.ts';
import { filledBlanks } from '@anki-hebrew/card/ai/suggest.ts';
import type { FieldKey, FieldValues } from '@anki-hebrew/anki/note-type.ts';
import ClaudeButton from '../ui/ClaudeButton.svelte';
import CopyDetails from '../ui/CopyDetails.svelte';

let {
  request,
  blocker,
  edits,
  examples,
  onedit,
  onexamples,
  onclaudeoff,
  suggested = $bindable(),
}: {
  // What Claude is asked about, as the inputs hold it now.
  request: SuggestRequest;
  // Why there is nothing to ask for yet.
  blocker: string | undefined;
  edits: FieldValues;
  examples: readonly Example[];
  onedit: (field: FieldKey, value: string) => void;
  onexamples: (examples: Example[]) => void;
  onclaudeoff?: (access: ClaudeAccess) => void;
  // What Claude last wrote into each field, which the field's badge compares with what it holds.
  suggested: Suggestions;
} = $props();

type Asking =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'answered'; message: string }
  | { kind: 'failed'; message: string; details: string | undefined };

let asking: Asking = $state.raw({ kind: 'idle' });

async function ask() {
  if (blocker !== undefined || asking.kind === 'asking') return;
  const asked = JSON.stringify(request);
  asking = { kind: 'asking' };
  try {
    const suggestions = await askForSuggestions(request);
    if (JSON.stringify(request) !== asked) {
      asking = {
        kind: 'answered',
        message:
          'You made changes while Claude was answering, so Claude filled in nothing. ' +
          'Click “Suggest with Claude” to ask again.',
      };
      return;
    }
    const filled = filledBlanks(suggestions, edits, examples);
    for (const field of SUGGESTED_HINTS) {
      const value = filled[field];
      if (value !== undefined) onedit(field, value);
    }
    if (filled.examples !== undefined) onexamples(filled.examples);
    suggested = { ...suggested, ...filled };
    asking =
      Object.keys(filled).length === 0
        ? { kind: 'answered', message: 'Claude had nothing to add to the blank fields.' }
        : { kind: 'idle' };
  } catch (error) {
    asking = { kind: 'failed', message: errorMessage(error), details: errorDetails(error) };
    const off = accessAfterFailure(error);
    if (off !== undefined) onclaudeoff?.(off);
  }
}
</script>

<!-- In its section's header, so the status line stacks under the button, kept narrow. -->
<div class="flex max-w-sm flex-col items-start gap-1 sm:items-end">
  <ClaudeButton
    label="Suggest with Claude"
    title="Claude fills the blank hints and examples. Each one is marked “Suggested” until you edit it."
    busy={asking.kind === 'asking'}
    disabled={blocker !== undefined}
    describedBy="suggest-status"
    onclick={ask}
  />
  <p id="suggest-status" class="hint sm:text-right" aria-live="polite">
    {#if blocker !== undefined}
      {blocker}
    {:else if asking.kind === 'asking'}
      Asking Claude…
    {:else if asking.kind === 'failed'}
      <span class="text-red-400">Claude couldn't suggest hints and examples. {asking.message}</span>
      {#if asking.details !== undefined}
        <CopyDetails details={asking.details} />
      {/if}
    {:else if asking.kind === 'answered'}
      {asking.message}
    {/if}
  </p>
</div>
