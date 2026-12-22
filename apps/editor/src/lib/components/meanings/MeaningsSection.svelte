<script lang="ts">
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import { type MeaningLine, withMeaningsReplaced } from '@anki-hebrew/card/meanings.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import Section from '../ui/Section.svelte';
import ClaudeVerbMeanings from './ClaudeVerbMeanings.svelte';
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
</script>

<Section title="Meanings">
  <MeaningsInput bind:meanings {held} {prepositions} />
  {#if prepositions !== undefined}
    <PrepositionHelp suggested={prepositions.suggested} />
  {/if}
  {#if verbMeanings !== undefined}
    <ClaudeVerbMeanings
      request={verbMeanings}
      onuse={(used) => (meanings = withMeaningsReplaced(meanings, used))}
      {onclaudeoff}
    />
  {/if}
</Section>
