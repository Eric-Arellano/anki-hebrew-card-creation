<script lang="ts">
import type { Held } from '#lib/card/changed-from.ts';
import { PART_OF_SPEECH_HELP, VERB_WITHOUT_INFINITIVE_HELP } from '#lib/field-help.ts';
import { PARTS_OF_SPEECH, type PartOfSpeech } from '#lib/note-type.ts';
import ChoiceChips from './grammar/ChoiceChips.svelte';
import QuotedText from './ui/QuotedText.svelte';

const LABELS = {
  noun: 'Noun',
  verb: 'Verb',
  adjective: 'Adjective',
  adverb: 'Adverb',
  preposition: 'Preposition',
  phrase: 'Phrase',
  other: 'Other',
} satisfies Record<PartOfSpeech, string>;

const OPTIONS = PARTS_OF_SPEECH.map((value) => ({ value, label: LABELS[value] }));

let {
  partOfSpeech = $bindable(),
  held,
  offered,
  unoffered,
}: {
  partOfSpeech: PartOfSpeech | undefined;
  // '' when unchosen.
  held: Held<PartOfSpeech | ''>;
  // What the dictionary has where a note holds something else.
  offered: readonly PartOfSpeech[] | undefined;
  // What a loaded note holds that no chip offers.
  unoffered: string | undefined;
} = $props();
</script>

<div class="space-y-1">
  <ChoiceChips
    legend="Part of speech"
    name="part-of-speech"
    legendHidden
    options={OPTIONS}
    {offered}
    {unoffered}
    {held}
    bind:value={partOfSpeech}
  />
  {#if partOfSpeech !== undefined}
    <div class="hint space-y-1">
      <p><QuotedText text={PART_OF_SPEECH_HELP[partOfSpeech]} /></p>
      {#if partOfSpeech === 'verb'}
        <details>
          <summary class="cursor-pointer">No infinitive?</summary>
          <p class="mt-1">{VERB_WITHOUT_INFINITIVE_HELP}</p>
        </details>
      {/if}
    </div>
  {/if}
</div>
