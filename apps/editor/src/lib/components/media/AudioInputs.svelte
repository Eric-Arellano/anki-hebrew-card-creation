<script lang="ts">
// Listens on the window, beside every `ImagesInput`, which leave audio to these boxes wherever it
// is pasted or dropped. A box takes what lands on it, and the rest goes to the one box still
// empty, since which form a recording says would otherwise be a guess.
import { attachmentsChange } from '@anki-hebrew/card/changed-from.ts';
import type { Recordings } from '@anki-hebrew/card/draft.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/inputs.ts';
import type { Attachment, RecordedForm } from '@anki-hebrew/card/attachments.ts';
import { boxForStrayRecording, isAudio, pastedFiles, recordedFormAt } from '#lib/media/attach.ts';
import ChangedFrom from '../ui/ChangedFrom.svelte';
import AudioInput from './AudioInput.svelte';

type Spelled = { unpointed: string; pointed: string };

let {
  audio = $bindable(),
  held,
  word,
  verbPast,
}: {
  audio: Recordings;
  // What Anki holds, while there is a note to differ from.
  held: Recordings | undefined;
  word: Spelled;
  // While the note holds one.
  verbPast: Spelled | undefined;
} = $props();

const BOXES = {
  word: {
    label: 'Audio',
    spellingInput: INPUT_NAMES.word,
    // Each card type's template falls back to `{{tts}}` on `Word pointed` while `Audio` is empty.
    whenBlank: 'Optional. Without a recording, Anki reads the pointed word aloud.',
  },
  verbPast: {
    label: 'Past audio',
    spellingInput: INPUT_NAMES.unpointedPast,
    whenBlank: "Optional. It plays after the word's audio when you see the answer.",
  },
} as const satisfies Record<RecordedForm, object>;

const shownForms: RecordedForm[] = $derived(
  verbPast === undefined ? ['word'] : ['word', 'verbPast'],
);
const boxes: Partial<Record<RecordedForm, AudioInput>> = $state({});
let refusal: string | undefined = $state.raw();

function spellingOf(form: RecordedForm): Spelled {
  return form === 'word' ? word : (verbPast ?? { unpointed: '', pointed: '' });
}

function listed(recording: Attachment | undefined): Attachment[] {
  return recording === undefined ? [] : [recording];
}

// Takes nothing unless `files` holds audio.
function attach(target: EventTarget | null, files: readonly File[]): boolean {
  if (!files.some(isAudio)) return false;
  const form =
    recordedFormAt(target) ??
    boxForStrayRecording(
      shownForms.map((shown) => ({ form: shown, filled: audio[shown] !== undefined })),
    );
  if (form === undefined) {
    // Only two boxes leave it a guess: both empty, or both full.
    refusal =
      audio.word === undefined
        ? 'Which recording is it? Drop it on Audio or Past audio.'
        : 'Both recordings are attached. Drop it on the one it replaces.';
    return true;
  }
  refusal = undefined;
  boxes[form]?.attach(files);
  return true;
}

function onpaste(event: ClipboardEvent) {
  if (attach(event.target, pastedFiles(event.clipboardData))) event.preventDefault();
}

function ondrop(event: DragEvent) {
  if (attach(event.target, [...(event.dataTransfer?.files ?? [])])) event.preventDefault();
}
</script>

<svelte:window {onpaste} {ondrop} />

{#each shownForms as form (form)}
  {@const { label, spellingInput, whenBlank } = BOXES[form]}
  {@const { unpointed, pointed } = spellingOf(form)}
  <ChangedFrom
    {label}
    change={attachmentsChange(held && listed(held[form]), listed(audio[form]), 'recording')}
    quoted={false}
    onrestore={() => (audio[form] = held?.[form])}
  >
    <AudioInput
      bind:this={boxes[form]}
      bind:audio={audio[form]}
      {form}
      {label}
      spelling={unpointed}
      {pointed}
      {spellingInput}
      {whenBlank}
    />
  </ChangedFrom>
{/each}

{#if refusal !== undefined}
  <p role="alert" class="text-red-400">{refusal}</p>
{/if}
