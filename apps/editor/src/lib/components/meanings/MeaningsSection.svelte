<script lang="ts">
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import {
  canImproveVerbMeanings,
  isAboutSameVerb,
  withVerbMeaningsImproved,
} from '@anki-hebrew/card/ai/verb-meanings.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import { isOffered, type MeaningLine } from '@anki-hebrew/card/meanings/line.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import { tick } from 'svelte';
import { accessAfterFailure, askForVerbMeanings } from '#lib/ai/ask.ts';
import { errorDetails, errorMessage } from '#lib/api/http.ts';
import ClaudeButton, { type Asking } from '../ui/ClaudeButton.svelte';
import Section from '../ui/Section.svelte';
import MeaningsInput from './MeaningsInput.svelte';
import PrepositionHelp from './PrepositionHelp.svelte';

let {
  meanings = $bindable(),
  held,
  prepositions,
  verbMeanings,
  onclaudeoff,
}: {
  meanings: MeaningLine[];
  held: Held<readonly MeaningLine[]>;
  // Present for a verb, with any prepositions the dictionary suggests.
  prepositions: { suggested: readonly GovernedPreposition[] } | undefined;
  // What “Improve with Claude” would ask, for a verb while Claude is ready.
  verbMeanings: VerbMeaningsRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

let asking: Asking = $state.raw({ kind: 'idle' });

async function improve(request: VerbMeaningsRequest) {
  asking = { kind: 'asking' };
  try {
    const answer = await askForVerbMeanings(request);
    if (verbMeanings === undefined || !isAboutSameVerb(request, verbMeanings)) {
      asking = {
        kind: 'answered',
        message:
          'You changed the word while Claude was answering. ' +
          'Click “Improve with Claude” to ask about the new one.',
      };
      return;
    }
    await replaceLines(withVerbMeaningsImproved(meanings, request, answer.meanings));
    // Seen only while the button still shows, since it goes once Claude has nothing left to do.
    asking = {
      kind: 'answered',
      message:
        'A meaning still has no preposition. ' +
        'Choose one, or click “Improve with Claude” to ask again.',
    };
  } catch (error) {
    asking = { kind: 'failed', message: errorMessage(error), details: errorDetails(error) };
    const off = accessAfterFailure(error);
    if (off !== undefined) onclaudeoff?.(off);
  }
}

// The learner may be typing in the list when Claude answers. A typed line is keyed by its object, so
// Claude's changes go into the object already there, which keeps its row. The browser drops the
// focus from a row that moves, so it goes back.
async function replaceLines(improved: MeaningLine[]) {
  const focused = document.activeElement;
  const typed = meanings.filter((line) => !isOffered(line));
  const typedImproved: MeaningLine[] = improved.filter((line) => !isOffered(line));
  meanings = improved.map((line) => {
    const before = typed[typedImproved.indexOf(line)];
    return before === undefined ? line : Object.assign(before, line);
  });
  await tick();
  if (focused instanceof HTMLElement && focused !== document.activeElement) focused.focus();
}
</script>

<Section
  title="Meanings"
  required
  description={meanings.some(isOffered)
    ? 'Your Anki card will teach the meanings you check or type.'
    : undefined}
>
  {#snippet actions()}
    {#if verbMeanings !== undefined &&
      (asking.kind === 'asking' || canImproveVerbMeanings(meanings))}
      <ClaudeButton
        label="Improve with Claude"
        title="Claude shortens the wording, fills in the prepositions and may add meanings. You choose which ones to keep."
        blocker={verbMeanings.word === '' ? 'Type the verb first.' : undefined}
        {asking}
        failure="Claude couldn't improve the meanings."
        onclick={() => improve(verbMeanings)}
      />
    {/if}
  {/snippet}
  <MeaningsInput bind:meanings {held} {prepositions} />
  {#if prepositions !== undefined}
    <PrepositionHelp suggested={prepositions.suggested} />
  {/if}
</Section>
