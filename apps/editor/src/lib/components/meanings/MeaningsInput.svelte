<script lang="ts">
// Every meaning, once: Wiktionary's definitions of the picked entry and what Claude made of them,
// each a checkbox that opens into a row to edit once checked, and the rows the learner typed.
// *Rejected: a box of checkboxes above the rows, because each checked meaning shows twice, and
// editing its row leaves the two disagreeing.*
// *Rejected: starting with nothing checked, because checking each meaning is tedious.*
// *Rejected: a How many? fold under the list, advising one or two meanings, because it was noise
// on every card, and unchecking a line shows at once what it does.*
import { inputId } from '#lib/input-ids.ts';
import { untrack } from 'svelte';
import { type Held, pairRows } from '@anki-hebrew/card/changed-from.ts';
import {
  blankMeaning,
  combinedDefinitions,
  currentNote,
  englishOrOffered,
  isBlankMeaning,
  isOffered,
  linesOnCard,
  type MeaningLine,
  newFromClaude,
  type OfferedLine,
  prepositionLabel,
  swappableWording,
  withLineChecked,
  withLineMoved,
  withLineOffCard,
  withLineRestored,
  withWordingSwapped,
} from '@anki-hebrew/card/meanings.ts';
import type { GovernedPreposition } from '@anki-hebrew/hebrew/preposition.ts';
import Checkbox from '../ui/Checkbox.svelte';
import RemovedRow from '../ui/RemovedRow.svelte';
import ClaudeOnMeaning from './ClaudeOnMeaning.svelte';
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
const offersLines = $derived(meanings.some(isOffered));

function toggle(line: OfferedLine, checked: boolean) {
  meanings = (checked ? withLineChecked : withLineOffCard)(meanings, line);
}

function labelAt(index: number) {
  return index === 0 ? 'English meaning' : `English meaning ${index + 1}`;
}

// With nothing on the card, the save bar's "English meaning" links to the first checkbox.
const firstToCheck = $derived(rows.length === 0 ? meanings[0] : undefined);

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

{#snippet meaningRow(line: MeaningLine)}
  {@const index = rows.indexOf(line)}
  {@const label = labelAt(index)}
  <MeaningRow
    {label}
    {index}
    count={rows.length}
    isOnlyLine={meanings.length === 1}
    held={pairing && (pairing.was[index] ?? blankMeaning())}
    {prepositions}
    englishId={index === 0 ? inputId('meanings') : undefined}
    prepositionId={index === needsPreposition ? inputId('preposition') : undefined}
    bind:english={line.english}
    bind:preposition={line.preposition}
    besideRemovable={!rows.every(isOffered)}
    onmove={(by) => (meanings = withLineMoved(meanings, line, by))}
    onremove={isOffered(line) ? undefined : () => (meanings = withLineOffCard(meanings, line))}
  />
{/snippet}

<!-- `grid-cols-1` lets a row shrink below its inputs' intrinsic width, which overflows a phone. -->
<fieldset class="grid grid-cols-1 content-start gap-3">
  <!-- The section's title says as much to the eye. -->
  <legend class="sr-only">English meaning</legend>
  <ul class="grid grid-cols-1 gap-3">
    <!-- Keyed, since checking a line replaces it, and the checkbox keeps its focus. -->
    {#each meanings as line (line.key ?? line)}
      {@const combined = combinedDefinitions(meanings, line)}
      {@const otherWording = swappableWording(meanings, line)}
      {@const origin = newFromClaude(meanings, line)}
      {@const note = prepositions && currentNote(line)}
      <li class="grid grid-cols-1 gap-1">
        <div class="flex items-start gap-2">
          {#if isOffered(line)}
            {#snippet wording()}
              {englishOrOffered(line)}
              {#if prepositions !== undefined && !line.checked && line.preposition !== undefined}
                <bdi
                  lang={line.preposition === 'none' ? 'en' : 'he'}
                  class={['chip px-2 py-0', line.preposition === 'none' ? 'text-sm' : 'text-lg']}
                  >{prepositionLabel(line.preposition)}</bdi
                >
              {/if}
            {/snippet}
            <!-- As tall as the row's inputs while there is one, to sit level with them. -->
            <div class={['flex items-center', line.checked && 'h-10.5 shrink-0']} lang="en">
              <Checkbox
                id={line === firstToCheck ? inputId('meanings') : undefined}
                label={wording}
                labelHidden={line.checked}
                bind:checked={() => line.checked, (checked) => toggle(line, checked)}
              />
            </div>
          {:else if offersLines}
            <!-- Keeps a typed row in line with the checked ones. -->
            <span class="w-5 shrink-0" aria-hidden="true"></span>
          {/if}
          {#if !isOffered(line) || line.checked}
            <div class="min-w-0 grow">{@render meaningRow(line)}</div>
          {/if}
        </div>
        {#if combined.length > 0 || (otherWording ?? origin ?? note) !== undefined}
          <!-- Under the English, past the checkbox. -->
          <div class={{ 'ps-7': offersLines }}>
            <ClaudeOnMeaning
              {combined}
              {origin}
              {otherWording}
              onswap={() => (meanings = withWordingSwapped(meanings, line))}
              {note}
            />
          </div>
        {/if}
      </li>
    {/each}
  </ul>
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
