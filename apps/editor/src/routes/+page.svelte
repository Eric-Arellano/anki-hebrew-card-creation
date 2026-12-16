<script lang="ts">
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { LoadedNote } from '#lib/api/anki.ts';
import CardEditor from '#lib/components/CardEditor.svelte';
import type { PageProps } from './$types';

let { data }: PageProps = $props();

let card = $state(0);
// The note the current card edits, or `undefined` for a new one.
let note: LoadedNote | undefined = $state.raw();
// Above the `{#key}`, so once a reply turns Claude off, it stays off for every later card until
// the page reloads.
let claude: ClaudeAccess = $derived(data.claude);

function start(next: LoadedNote | undefined) {
  note = next;
  card += 1;
}
</script>

<!-- Remounted for each card, so no input, attachment or message of the last one can carry over,
     including state added later. It also rechecks Anki, which may have closed since. A loaded
     note is a card too, so the editor reads it once, as its starting draft. -->
{#key card}
  <CardEditor
    {note}
    {claude}
    onclaudeoff={(off) => (claude = off)}
    onnextcard={() => start(undefined)}
    onopennote={start}
  />
{/key}
