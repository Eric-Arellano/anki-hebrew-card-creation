<script lang="ts">
import type {
  NewFromClaude,
  swappableWording,
} from '@anki-hebrew/card/meanings/claudes-wording.ts';
import { type PrepositionNote, prepositionLabel } from '@anki-hebrew/card/meanings/line.ts';

let {
  combined,
  onseparate,
  origin,
  otherWording,
  onswap,
  note,
}: {
  // The definitions of Wiktionary's that Claude combined into the meaning, if it did.
  combined: readonly string[];
  onseparate: () => void;
  // Where the meaning came from, if Claude made a new line for it.
  origin: NewFromClaude | undefined;
  otherWording: ReturnType<typeof swappableWording>;
  onswap: () => void;
  note: PrepositionNote | undefined;
} = $props();
</script>

<!-- Wiktionary's words are isolated, since a definition can quote Hebrew. -->
{#if combined.length > 0}
  <div class="hint">
    <p>
      Combines {combined.length} of Wiktionary’s meanings ·
      <button
        type="button"
        class="link border-0 bg-transparent p-0 hover:bg-transparent"
        data-regroup
        onclick={onseparate}
      >
        Separate
      </button>
    </p>
    <ul class="list-disc ps-5">
      {#each combined as definition (definition)}
        <li><bdi lang="en">{definition}</bdi></li>
      {/each}
    </ul>
  </div>
{/if}
{#if origin !== undefined}
  <p class="hint">
    <span class="chip claude-tag"
      >{origin.from.length > 0 ? 'Split by Claude' : 'Added by Claude'}</span
    >
    {#if origin.from.length > 0}
      from
      {#each origin.from as definition, index (definition)}
        {index > 0 ? 'and ' : ''}“<bdi class="break-words" lang="en">{definition}</bdi>”
      {/each}
    {/if}
  </p>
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
