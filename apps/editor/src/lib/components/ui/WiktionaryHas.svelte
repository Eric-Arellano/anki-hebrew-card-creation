<script lang="ts" generics="T extends string">
import type { Snippet } from 'svelte';

let {
  label,
  lang,
  lead,
  options,
  labelOf = (option) => option,
  isChosen,
  onchoose,
}: {
  // The input's own label, naming the group for a screen reader.
  label: string;
  lang: 'he' | 'en';
  // What leads the chips, where “Wiktionary has” isn't enough.
  lead?: Snippet;
  options: readonly T[];
  labelOf?: (option: T) => string;
  isChosen: (option: T) => boolean;
  onchoose: (option: T) => void;
} = $props();
</script>

<fieldset class="flex flex-wrap items-center gap-1">
  <legend class="sr-only">Choices for {label}</legend>
  <!-- The legend names the plain lead for a screen reader, but not an instruction, which takes a
       line of its own so the chips stay together. -->
  {#if lead === undefined}
    <span class="hint" aria-hidden="true">Wiktionary has</span>
  {:else}
    <span class="hint basis-full">{@render lead()}</span>
  {/if}
  {#each options as option (option)}
    <button
      type="button"
      class={[
        'chip px-2 py-0 aria-pressed:border-sky-700 aria-pressed:bg-sky-700 aria-pressed:text-white',
        lang === 'he' ? 'text-lg' : 'text-sm',
      ]}
      {lang}
      aria-pressed={isChosen(option)}
      onclick={() => onchoose(option)}
    >
      {labelOf(option)}
    </button>
  {/each}
</fieldset>
