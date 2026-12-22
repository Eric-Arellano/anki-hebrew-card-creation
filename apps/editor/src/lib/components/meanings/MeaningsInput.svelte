<script lang="ts">
import { inputId } from '#lib/input-ids.ts';
import { untrack } from 'svelte';
import { type Held, pairRows, withoutRow, withRowMoved } from '@anki-hebrew/card/changed-from.ts';
import { blankMeaning, isBlankMeaning, type Meaning } from '@anki-hebrew/card/meanings.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import RemovedRow from '../ui/RemovedRow.svelte';
import MeaningRow from './MeaningRow.svelte';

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
    <MeaningRow
      {label}
      {index}
      count={meanings.length}
      held={pairing && (pairing.was[index] ?? blankMeaning())}
      {prepositions}
      englishId={index === 0 ? inputId('meanings') : undefined}
      prepositionId={index === needsPreposition ? inputId('preposition') : undefined}
      bind:english={meaning.english}
      bind:preposition={meaning.preposition}
      onmove={(by) => (meanings = withRowMoved(meanings, index, by))}
      onremove={() => (meanings = withoutRow(meanings, index, blankMeaning))}
    />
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
