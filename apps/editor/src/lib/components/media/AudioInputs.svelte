<script lang="ts">
import type { Attachment, RecordedForm } from '@anki-hebrew/card/attachments.ts';
import { attachmentsChange } from '@anki-hebrew/card/changed-from.ts';
import type { Recordings } from '@anki-hebrew/card/draft.ts';
import { INPUT_NAMES } from '@anki-hebrew/card/inputs.ts';
import type { ComponentProps } from 'svelte';
import { inputId } from '#lib/input-ids.ts';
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

// The name of the input each form's spelling comes from.
const SPELLING_INPUTS: Record<RecordedForm, string> = {
  word: INPUT_NAMES.word,
  verbPast: INPUT_NAMES.unpointedPast,
};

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

// Each card's template falls back to `{{tts}}` on `Word pointed`, which is a verb's infinitive alone,
// while `Audio` is empty.
function whenBlank(form: RecordedForm): ComponentProps<typeof AudioInput>['whenBlank'] {
  if (form === 'verbPast') return { message: "Without a recording, Anki doesn't say the past." };
  if (verbPast === undefined) {
    return { message: 'Anki reads the word aloud.', readAloud: word.pointed };
  }
  // `Audio` tells the two apart by their order, so it can't hold the past's alone.
  return audio.verbPast === undefined
    ? { message: 'Anki reads the infinitive aloud.', readAloud: word.pointed }
    : { message: 'The past has a recording, so the infinitive needs one too.' };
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
      spellingInput={SPELLING_INPUTS[form]}
      whenBlank={whenBlank(form)}
    />
  </ChangedFrom>
{/each}

{#if refusal !== undefined}
  <p role="alert" class="text-red-400">{refusal}</p>
{/if}
