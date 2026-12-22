<script lang="ts">
import { type Held, textChange } from '@anki-hebrew/card/changed-from.ts';
import { isBlankMeaning, type Meaning } from '@anki-hebrew/card/meanings.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import PrepositionSelect from './PrepositionSelect.svelte';

let {
  label,
  index,
  count,
  held,
  prepositions,
  englishId,
  prepositionId,
  english = $bindable(),
  preposition = $bindable(),
  onmove,
  onremove,
}: {
  label: string;
  // Where the row sits among the `count` meanings of the card.
  index: number;
  count: number;
  // The meaning Anki holds for this row, blank for a row Anki lacks.
  held: Held<Meaning>;
  // Present for a verb, whose every meaning takes a preposition, with any the dictionary suggests.
  prepositions: { suggested: readonly GovernedPreposition[] } | undefined;
  englishId: string | undefined;
  prepositionId: string | undefined;
  english: Meaning['english'];
  preposition: Meaning['preposition'];
  onmove: (by: -1 | 1) => void;
  onremove: () => void;
} = $props();

const blank = $derived(isBlankMeaning({ english }));
</script>

<!-- Aligned by their tops, so a marker under one control leaves the rest in line. `py-2` gives
     each button the height of a text-2xl input. On a phone a verb's English takes a line of its
     own, since beside a preposition and the buttons it would show only a few letters. -->
<div class="flex flex-wrap items-start gap-2 sm:flex-nowrap">
  <div class={['min-w-0 grow', prepositions === undefined ? 'basis-0' : 'basis-full sm:basis-0']}>
    <ChangedFrom
      {label}
      lang="en"
      change={textChange(held?.english, english)}
      onrestore={() => (english = held?.english ?? '')}
    >
      <input
        id={englishId}
        class="w-full text-2xl"
        lang="en"
        aria-label={label}
        required={index === 0}
        bind:value={english}
      >
    </ChangedFrom>
  </div>
  {#if prepositions !== undefined}
    <PrepositionSelect
      id={prepositionId}
      label="Preposition for {english.trim() || label}"
      held={held && (held.preposition ?? '')}
      suggested={prepositions.suggested}
      required={!blank}
      bind:value={preposition}
    />
  {/if}
  {#if count > 1}
    <button
      type="button"
      class="w-8 shrink-0 px-0 py-2"
      aria-label="Move {label} up"
      disabled={index === 0}
      onclick={() => onmove(-1)}
    >
      ↑
    </button>
    <button
      type="button"
      class="w-8 shrink-0 px-0 py-2"
      aria-label="Move {label} down"
      disabled={index === count - 1}
      onclick={() => onmove(1)}
    >
      ↓
    </button>
  {/if}
  <button
    type="button"
    class="w-8 shrink-0 px-0 py-2"
    aria-label="{count === 1 ? 'Clear' : 'Remove'} {label}"
    disabled={count === 1 && blank}
    onclick={onremove}
  >
    ×
  </button>
</div>
