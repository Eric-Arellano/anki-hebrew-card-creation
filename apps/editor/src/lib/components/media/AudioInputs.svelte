<script lang="ts">
import { inputId } from '#lib/input-ids.ts';
// Listens on the window, beside every `ImagesInput`, which leave audio to these boxes wherever it
// is pasted or dropped. A box takes what lands on it. Elsewhere, a Forvo download goes to the form
// its name spells, and any other recording goes to the one box still empty, since which form it
// says would otherwise be a guess.
import { attachmentsChange } from '@anki-hebrew/card/changed-from.ts';
import type { Recordings } from '@anki-hebrew/card/draft.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/inputs.ts';
import type { Attachment, RecordedForm } from '@anki-hebrew/card/attachments.ts';
import {
  boxForStrayRecording,
  isAudio,
  pastedFiles,
  recordedFormAt,
  recordedFormNamedBy,
} from '#lib/media/attach.ts';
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
    spellingInput: INPUT_NAMES.word,
    // Each card type's template falls back to `{{tts}}` on `Word pointed` while `Audio` is empty.
    whenBlank: 'Optional. Without a recording, Anki reads the pointed word aloud.',
  },
  verbPast: {
    spellingInput: INPUT_NAMES.unpointedPast,
    whenBlank: "Optional. It plays after the infinitive's audio when you see the answer.",
  },
} as const satisfies Record<RecordedForm, object>;

const shownForms: RecordedForm[] = $derived(
  verbPast === undefined ? ['word'] : ['word', 'verbPast'],
);
const spellings = $derived(
  shownForms.map((form) => ({ form, spelling: spellingOf(form).unpointed })),
);
// A verb's two boxes each say which form they hold, as the editor's inputs do.
const labels: Record<RecordedForm, string> = $derived({
  word: verbPast === undefined ? 'Audio' : 'Infinitive audio',
  verbPast: 'Past audio',
});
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
  const recordings = files.filter(isAudio);
  if (recordings.length === 0) return false;
  const boxed = recordedFormAt(target);
  if (boxed !== undefined) {
    place(boxed, recordings);
    return true;
  }
  // A download for the past and one for the infinitive can arrive together, each for its own box.
  const named = recordings.map((file) => recordedFormNamedBy(file.name, spellings));
  const namedForms = named.filter((form) => form !== undefined);
  if (namedForms.length === recordings.length) {
    for (const form of new Set(namedForms)) {
      place(
        form,
        recordings.filter((_, index) => named[index] === form),
      );
    }
    return true;
  }
  const form = boxForStrayRecording(
    shownForms.map((shown) => ({ form: shown, filled: audio[shown] !== undefined })),
  );
  if (form === undefined) {
    // Only two boxes leave it a guess: both empty, or both full.
    refusal =
      audio.word === undefined
        ? `Drop the recording on “${labels.word}” or “${labels.verbPast}”, for the form it says.`
        : 'Both recordings are attached. Drop the new recording on the one it replaces.';
    return true;
  }
  place(form, recordings);
  return true;
}

function place(form: RecordedForm, recordings: readonly File[]) {
  refusal = undefined;
  boxes[form]?.attach(recordings);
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
  {@const { spellingInput, whenBlank } = BOXES[form]}
  {@const label = labels[form]}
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
      id={form === 'word' ? inputId('audio') : undefined}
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
