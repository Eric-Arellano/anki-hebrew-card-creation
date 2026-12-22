<script lang="ts">
import {
  type PrepositionNote,
  prepositionLabel,
  type swappableWording,
} from '@anki-hebrew/card/meanings.ts';

let {
  combined,
  otherWording,
  onswap,
  note,
}: {
  // The definitions of Wiktionary's that Claude combined into the meaning, if it did.
  combined: readonly string[];
  otherWording: ReturnType<typeof swappableWording>;
  onswap: () => void;
  note: PrepositionNote | undefined;
} = $props();
</script>

<!-- Wiktionary's words are isolated, since a definition can quote Hebrew. -->
{#if combined.length > 0}
  <div class="hint">
    <p>Combines {combined.length} of Wiktionary’s meanings:</p>
    <ul class="list-disc ps-5">
      {#each combined as definition (definition)}
        <li><bdi lang="en">{definition}</bdi></li>
      {/each}
    </ul>
  </div>
{/if}
{#if otherWording !== undefined}
  <p class="hint">
    {otherWording.source === 'claude' ? 'Claude' : 'Wiktionary'}{otherWording.isEdited
      ? ', with your edits'
      : ''}: “<bdi class="break-words" lang="en">{otherWording.english}</bdi>” ·
    <button
      type="button"
      class="link border-0 bg-transparent p-0 hover:bg-transparent"
      aria-label="Use this wording: {otherWording.english}"
      onclick={onswap}
    >
      Use this
    </button>
  </p>
{/if}
{#if note !== undefined}
  <p class="hint">
    {#if note.instead !== undefined}
      Claude would choose “<bdi lang={note.instead === 'none' ? 'en' : 'he'}
        >{prepositionLabel(note.instead)}</bdi
      >”.
    {/if}
    {note.text}
  </p>
{/if}
