<script lang="ts">
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import { isOffered, type MeaningLine, withMeaningsReplaced } from '@anki-hebrew/card/meanings.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import Section from '../ui/Section.svelte';
import ClaudeVerbMeanings from './ClaudeVerbMeanings.svelte';
import MeaningChoices from './MeaningChoices.svelte';
import MeaningsInput from './MeaningsInput.svelte';
import PrepositionHelp from './PrepositionHelp.svelte';

let {
  meanings = $bindable(),
  held,
  entryWord,
  prepositions,
  verbMeanings,
  onclaudeoff,
}: {
  meanings: MeaningLine[];
  held: Held<readonly MeaningLine[]>;
  // The picked Wiktionary entry's word, pointed where Wiktionary points it.
  entryWord: string | undefined;
  // Present for a verb, with any prepositions the dictionary suggests.
  prepositions: { suggested: readonly GovernedPreposition[] } | undefined;
  // What Suggest meanings would ask Claude, for a verb while Claude is ready.
  verbMeanings: VerbMeaningsRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();
</script>

<Section title="Meanings">
  {#if entryWord !== undefined && meanings.some(isOffered)}
    <MeaningChoices bind:meanings word={entryWord} />
  {/if}
  {#if prepositions !== undefined}
    <PrepositionHelp suggested={prepositions.suggested} />
  {/if}
  <MeaningsInput bind:meanings {held} {prepositions} />
  {#if verbMeanings !== undefined}
    <ClaudeVerbMeanings
      request={verbMeanings}
      onuse={(used) => (meanings = withMeaningsReplaced(meanings, used))}
      {onclaudeoff}
    />
  {/if}
</Section>
