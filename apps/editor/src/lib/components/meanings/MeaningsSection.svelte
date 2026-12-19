<script lang="ts">
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import type { Meaning } from '@anki-hebrew/card/meanings.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import Section from '../ui/Section.svelte';
import MeaningChoices from './MeaningChoices.svelte';
import MeaningsInput from './MeaningsInput.svelte';
import PrepositionHelp from './PrepositionHelp.svelte';

let {
  meanings = $bindable(),
  held,
  wiktionary,
  prepositions,
  verbMeanings,
  answerLasts,
  onclaudeoff,
}: {
  meanings: Meaning[];
  held: Held<readonly Meaning[]>;
  // The picked entry's word and definitions, while it has any.
  wiktionary: { word: string; definitions: readonly string[] } | undefined;
  // Present for a verb, with any prepositions the dictionary suggests.
  prepositions: { suggested: readonly GovernedPreposition[] } | undefined;
  // What Suggest meanings would ask Claude, for a verb while Claude is ready.
  verbMeanings: VerbMeaningsRequest | undefined;
  // Claude's answer lasts while this stays the same: the picked entry, or the word without one.
  answerLasts: unknown;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();
</script>

<Section title="Meanings">
  {#if wiktionary !== undefined || verbMeanings !== undefined}
    {#key answerLasts}
      <MeaningChoices bind:meanings {wiktionary} claude={verbMeanings} {onclaudeoff} />
    {/key}
  {/if}
  {#if prepositions !== undefined}
    <PrepositionHelp suggested={prepositions.suggested} />
  {/if}
  <MeaningsInput bind:meanings {held} {prepositions} />
</Section>
