<script lang="ts" generics="T extends string">
import { type Held, textChange } from '@anki-hebrew/card/changed-from.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import WiktionaryHas from '../ui/WiktionaryHas.svelte';
import UnofferedValue from './UnofferedValue.svelte';

const id = $props.id();
const errorId = `${id}-error`;

let {
  legend,
  name = id,
  options,
  value = $bindable(),
  held,
  offered = [],
  unoffered,
  legendHidden = false,
}: {
  legend: string;
  // Distinguishes this group's radios from any other group's on the page.
  name?: string;
  options: readonly { value: T; label: string }[];
  // `undefined` until the human chooses, so nothing is chosen for them.
  value: T | undefined;
  // '' when unchosen.
  held?: Held<T | ''>;
  // What the dictionary has where a note holds something else, offered beside the options.
  offered?: readonly T[];
  // What a loaded note holds that no option is, shown until the human chooses.
  unoffered?: string;
  // Where a heading above already says it, so only a screen reader hears it.
  legendHidden?: boolean;
} = $props();

const shownUnoffered = $derived(value === undefined ? unoffered : undefined);
// Compared by label, which is what the marker shows.
const change = $derived(
  held === undefined ? undefined : textChange(labelOf(held), labelOf(value ?? '')),
);

function labelOf(option: T | ''): string {
  return options.find((each) => each.value === option)?.label ?? option;
}
</script>

<div class="grid gap-1">
  <ChangedFrom label={legend} {change} onrestore={() => (value = held === '' ? undefined : held)}>
    <fieldset
      class="flex flex-wrap items-center gap-2"
      aria-describedby={shownUnoffered === undefined ? undefined : errorId}
    >
      <legend class={legendHidden ? 'sr-only' : 'field-label required-mark mb-1'}>{legend}</legend>
      {#each options as option (option.value)}
        <label
          class="chip cursor-pointer has-checked:border-sky-700 has-checked:bg-sky-700 has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-sky-400/40"
        >
          <input
            type="radio"
            class="sr-only"
            {name}
            value={option.value}
            required
            bind:group={value}
          >
          {option.label}
        </label>
      {/each}
      {#if shownUnoffered !== undefined}
        <UnofferedValue id={errorId} value={shownUnoffered} />
      {/if}
    </fieldset>
  </ChangedFrom>
  {#if offered.length > 0}
    <WiktionaryHas
      label={legend}
      lang="en"
      options={offered}
      {labelOf}
      isChosen={(option) => option === value}
      onchoose={(option) => (value = option)}
    />
  {/if}
</div>
