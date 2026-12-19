<script lang="ts">
import type { VerbMeaningsRequest } from '@anki-hebrew/card/ai/requests.ts';
import type { Held } from '@anki-hebrew/card/changed-from.ts';
import type { Meaning } from '@anki-hebrew/card/meanings.ts';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import Section from '../ui/Section.svelte';
import ClaudeVerbMeanings from './ClaudeVerbMeanings.svelte';
import MeaningsInput from './MeaningsInput.svelte';
import PrepositionHelp from './PrepositionHelp.svelte';
import WiktionaryMeanings from './WiktionaryMeanings.svelte';

let {
  meanings = $bindable(),
  held,
  wiktionary,
  prepositions,
  verbMeanings,
  onclaudeoff,
}: {
  meanings: Meaning[];
  held: Held<readonly Meaning[]>;
  // The picked entry's word and definitions, while it has any.
  wiktionary: { word: string; definitions: readonly string[] } | undefined;
  // Present for a verb, with any prepositions the dictionary suggests.
  prepositions: { suggested: readonly GovernedPreposition[] } | undefined;
  // What Choose prepositions would ask Claude, for a verb while Claude is ready.
  verbMeanings: VerbMeaningsRequest | undefined;
  onclaudeoff?: (access: ClaudeAccess) => void;
} = $props();
</script>

<Section title="Meanings">
  {#if wiktionary !== undefined}
    <WiktionaryMeanings word={wiktionary.word} definitions={wiktionary.definitions} bind:meanings />
  {/if}
  {#if prepositions !== undefined}
    <PrepositionHelp suggested={prepositions.suggested} />
  {/if}
  <MeaningsInput bind:meanings {held} {prepositions} />
  {#if verbMeanings !== undefined}
    <ClaudeVerbMeanings request={verbMeanings} onuse={(used) => (meanings = used)} {onclaudeoff} />
  {/if}
</Section>
