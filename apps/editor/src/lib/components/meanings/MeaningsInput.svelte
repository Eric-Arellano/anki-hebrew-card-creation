<script lang="ts">
import { inputId } from '#lib/input-ids.ts';
import { untrack } from 'svelte';
import {
  type Held,
  pairRows,
  textChange,
  withoutRow,
  withRowMoved,
} from '@anki-hebrew/card/changed-from.ts';
import { blankMeaning, isBlankMeaning, type Meaning } from '@anki-hebrew/card/meanings.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import RemovedRow from '../ui/RemovedRow.svelte';
import PrepositionSelect from './PrepositionSelect.svelte';

let {
  meanings = $bindable(),
  held,
  prepositions,
}: {
  meanings: Meaning[];
  // Marked meaning by meaning.
  held?: Held<readonly Meaning[]>;
  // Present for a verb, whose every meaning takes a preposition, with any the dictionary suggests.
  prepositions: { suggested: readonly GovernedPreposition[] } | undefined;
} = $props();

function labelAt(index: number) {
  return index === 0 ? 'English meaning' : `English meaning ${index + 1}`;
}

// The row whose select the save bar's "preposition" links to: the first that needs one.
const needsPreposition = $derived(
  prepositions === undefined
    ? -1
    : meanings.findIndex(
        (meaning) => !isBlankMeaning(meaning) && meaning.preposition === undefined,
      ),
);

// Each row's index when Anki's version was last loaded or saved, when the rows lined up with it.
const began = $derived(held && untrack(() => new Map(meanings.map((row, index) => [row, index]))));

const pairing = $derived(
  held &&
    pairRows(held, meanings, {
      fields: (row) => [row.english, row.preposition ?? ''],
      isBlank: isBlankMeaning,
      began: (row) => began?.get(row),
    }),
);

// A copy, since a restored row's input writes into it.
function restore(row: Meaning, at: number) {
  meanings = meanings.toSpliced(at, 0, { ...row });
}
</script>

<!-- `grid-cols-1` lets a row shrink below its inputs' intrinsic width, which overflows a phone. -->
<fieldset class="grid grid-cols-1 content-start gap-2">
  <legend class="field-label required-mark mb-1">English meaning</legend>
  {#each meanings as meaning, index (meaning)}
    {@const label = labelAt(index)}
    <!-- Aligned by their tops, so a marker under one control leaves the rest in line. `py-2` gives
         each button the height of a text-2xl input. On a phone a verb's English takes a line of its
         own, since beside a preposition and the buttons it would show only a few letters. -->
    <div class="flex flex-wrap items-start gap-2 sm:flex-nowrap">
      <div
        class={['min-w-0 grow', prepositions === undefined ? 'basis-0' : 'basis-full sm:basis-0']}
      >
        <ChangedFrom
          {label}
          lang="en"
          change={textChange(pairing && (pairing.was[index]?.english ?? ''), meaning.english)}
          onrestore={() => (meaning.english = pairing?.was[index]?.english ?? '')}
        >
          <input
            id={index === 0 ? inputId('meanings') : undefined}
            class="w-full text-2xl"
            lang="en"
            aria-label={label}
            required={index === 0}
            bind:value={meaning.english}
          >
        </ChangedFrom>
      </div>
      {#if prepositions !== undefined}
        <PrepositionSelect
          id={index === needsPreposition ? inputId('preposition') : undefined}
          label="Preposition for {meaning.english.trim() || label}"
          held={pairing && (pairing.was[index]?.preposition ?? '')}
          suggested={prepositions.suggested}
          required={!isBlankMeaning(meaning)}
          bind:value={meaning.preposition}
        />
      {/if}
      {#if meanings.length > 1}
        <button
          type="button"
          class="w-8 shrink-0 px-0 py-2"
          aria-label="Move {label} up"
          disabled={index === 0}
          onclick={() => (meanings = withRowMoved(meanings, index, -1))}
        >
          ↑
        </button>
        <button
          type="button"
          class="w-8 shrink-0 px-0 py-2"
          aria-label="Move {label} down"
          disabled={index === meanings.length - 1}
          onclick={() => (meanings = withRowMoved(meanings, index, 1))}
        >
          ↓
        </button>
      {/if}
      <button
        type="button"
        class="w-8 shrink-0 px-0 py-2"
        aria-label="{meanings.length === 1 ? 'Clear' : 'Remove'} {label}"
        disabled={meanings.length === 1 && isBlankMeaning(meaning)}
        onclick={() => (meanings = withoutRow(meanings, index, blankMeaning))}
      >
        ×
      </button>
    </div>
  {/each}
  {#each pairing?.removed ?? [] as { index, row, at } (index)}
    <RemovedRow label={labelAt(index)} onrestore={() => restore(row, at)}>
      “<bdi lang="en">{row.english}</bdi>”
    </RemovedRow>
  {/each}
  <button
    type="button"
    class="justify-self-start text-sm"
    onclick={() => (meanings = [...meanings, blankMeaning()])}
  >
    + Another meaning
  </button>
</fieldset>
