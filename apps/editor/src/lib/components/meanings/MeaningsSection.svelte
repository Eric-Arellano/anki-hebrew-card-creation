<script lang="ts">
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import {
  changesAnyMeaning,
  proposedVerbMeanings,
  verbMeaningsBlocker,
} from '@anki-hebrew/card/ai/verb-meanings.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import {
  type Meaning,
  type MeaningLine,
  withMeaningsReplaced,
} from '@anki-hebrew/card/meanings.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import { accessAfterFailure, askForVerbMeanings } from '#lib/ai/ask.ts';
import { errorDetails, errorMessage } from '#lib/api/http.ts';
import ClaudeButton, { type Asking } from '../ui/ClaudeButton.svelte';
import Section from '../ui/Section.svelte';
import ClaudeVerbMeanings, { type VerbMeaningsProposal } from './ClaudeVerbMeanings.svelte';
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
  // What Suggest meanings would ask Claude, for a verb while Claude is ready.
  verbMeanings: VerbMeaningsRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();

let asking: Asking = $state.raw({ kind: 'idle' });
let proposal: VerbMeaningsProposal | undefined = $state.raw();

async function ask(request: VerbMeaningsRequest) {
  const askedJson = JSON.stringify(request);
  const asked: VerbMeaningsRequest = JSON.parse(askedJson);
  proposal = undefined;
  asking = { kind: 'asking' };
  try {
    const answer = await askForVerbMeanings(asked);
    if (JSON.stringify(verbMeanings) !== askedJson) {
      asking = {
        kind: 'answered',
        message:
          'You changed the meanings while Claude was answering. ' +
          'Click “Suggest meanings with Claude” to ask about the new ones.',
      };
      return;
    }
    const proposed = proposedVerbMeanings(asked.meanings, answer.meanings);
    if (changesAnyMeaning(proposed)) {
      proposal = { asked, proposed };
      asking = { kind: 'idle' };
    } else if (proposed.some(({ note }) => note !== undefined)) {
      // A note on a meaning Claude kept is still worth reading: it is where Claude names another
      // preposition that fits as well as the human's.
      proposal = { asked, proposed };
      asking = {
        kind: 'answered',
        message:
          'Claude would keep your meanings and prepositions as they are, and left a note below.',
      };
    } else {
      asking = {
        kind: 'answered',
        message:
          proposed.length === 0
            ? 'Claude had no meanings to suggest.'
            : 'Claude would keep the meanings and prepositions as they are.',
      };
    }
  } catch (error) {
    asking = { kind: 'failed', message: errorMessage(error), details: errorDetails(error) };
    const off = accessAfterFailure(error);
    if (off !== undefined) onclaudeoff?.(off);
  }
}

function use(used: Meaning[]) {
  meanings = withMeaningsReplaced(meanings, used);
  proposal = undefined;
  asking = {
    kind: 'answered',
    message: 'Claude’s meanings are now in Meanings. You can edit them like your own.',
  };
}

function dismiss() {
  proposal = undefined;
  asking = { kind: 'idle' };
}
</script>

<Section title="Meanings">
  {#snippet actions()}
    {#if verbMeanings !== undefined}
      <ClaudeButton
        label="Suggest meanings with Claude"
        title="Claude drafts each meaning with its preposition. You check each one before using it."
        blocker={verbMeaningsBlocker(verbMeanings)}
        {asking}
        failure="Claude couldn't suggest meanings."
        onclick={() => ask(verbMeanings)}
      />
    {/if}
  {/snippet}
  <MeaningsInput bind:meanings {held} {prepositions} />
  {#if prepositions !== undefined}
    <PrepositionHelp suggested={prepositions.suggested} />
  {/if}
  {#if verbMeanings !== undefined && proposal !== undefined}
    <ClaudeVerbMeanings {proposal} request={verbMeanings} onuse={use} ondismiss={dismiss} />
  {/if}
</Section>
