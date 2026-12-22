<script lang="ts">
import { inputId } from '#lib/input-ids.ts';
import { untrack } from 'svelte';
import { type Held, pairRows } from '@anki-hebrew/card/changed-from.ts';
import {
  blankMeaning,
  isBlankMeaning,
  linesOnCard,
  type MeaningLine,
  withLineMoved,
  withLineOffCard,
  withLineRestored,
} from '@anki-hebrew/card/meanings.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import RemovedRow from '../ui/RemovedRow.svelte';
import MeaningRow from './MeaningRow.svelte';

let {
  meanings = $bindable(),
  held,
  prepositions,
}: {
  meanings: MeaningLine[];
  // Marked meaning by meaning.
  held?: Held<readonly MeaningLine[]>;
  // Present for a verb, whose every meaning takes a preposition, with any the dictionary suggests.
  prepositions: { suggested: readonly GovernedPreposition[] } | undefined;
} = $props();

const rows = $derived(linesOnCard(meanings));

function labelAt(index: number) {
  return index === 0 ? 'English meaning' : `English meaning ${index + 1}`;
}

// The row whose select the save bar's "preposition" links to: the first that needs one.
const needsPreposition = $derived(
  prepositions === undefined
    ? -1
    : rows.findIndex((row) => !isBlankMeaning(row) && row.preposition === undefined),
);

// Each row's index when Anki's version was last loaded or saved, when the rows lined up with it.
const began = $derived(held && untrack(() => new Map(rows.map((row, index) => [row, index]))));

const pairing = $derived(
  held &&
    pairRows(linesOnCard(held), rows, {
      fields: (row) => [row.english, row.preposition ?? ''],
      isBlank: isBlankMeaning,
      began: (row) => began?.get(row),
    }),
);
</script>

<!-- `grid-cols-1` lets a row shrink below its inputs' intrinsic width, which overflows a phone. -->
<fieldset class="grid grid-cols-1 content-start gap-2">
  <legend class="field-label required-mark mb-1">English meaning</legend>
  {#each rows as row, index (row)}
    {@const label = labelAt(index)}
    <MeaningRow
      {label}
      {index}
      count={rows.length}
      held={pairing && (pairing.was[index] ?? blankMeaning())}
      {prepositions}
      englishId={index === 0 ? inputId('meanings') : undefined}
      prepositionId={index === needsPreposition ? inputId('preposition') : undefined}
      bind:english={row.english}
      bind:preposition={row.preposition}
      onmove={(by) => (meanings = withLineMoved(meanings, row, by))}
      onremove={() => (meanings = withLineOffCard(meanings, row))}
    />
  {/each}
  {#each pairing?.removed ?? [] as { index, row, at } (index)}
    <RemovedRow
      label={labelAt(index)}
      onrestore={() => (meanings = withLineRestored(meanings, row, at))}
    >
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
