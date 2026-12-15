import { textareaToAnkiFieldHtml } from '@anki-hebrew/anki/html.ts';
import { imagesToAnkiFieldHtml, soundToAnkiField } from '@anki-hebrew/anki/media.ts';
import {
  type FieldKey,
  type FieldValues,
  toAnkiFields,
  VARIANT_ANSWERS,
  type VariantPrompt,
} from '@anki-hebrew/anki/note-type.ts';
import type { MediaDraft, Recordings } from '#lib/card/draft.ts';
import type { Attachment, NewAttachment } from '#lib/media/attach.ts';

type AttachmentsByField = Partial<
  Record<'images' | 'audio' | VariantPrompt, readonly Attachment[]>
>;

// In the order Anki plays them, which is also how `draftFromNote` tells them apart.
function recordingsInNote({ word, verbPast }: Recordings, withVerbPast: boolean): Attachment[] {
  return [word, ...(withVerbPast ? [verbPast] : [])].filter((recording) => recording !== undefined);
}

/** Where the note's media go: the fields shown, and whether the note holds a past. */
export type MediaShown = { shownFields: readonly FieldKey[]; withVerbPast: boolean };

// A hidden field gets nothing from the human, so a variant's images stay out while another part of
// speech hides the variants, just as their text does, and the past's recording while the note
// holds no past. `Images` and `Audio` are never shown as a textarea, and always reach the note.
function attachmentsReachingNote(
  media: MediaDraft,
  { shownFields, withVerbPast }: MediaShown,
): AttachmentsByField {
  const prompts = Object.keys(VARIANT_ANSWERS) as VariantPrompt[];
  return {
    images: media.images,
    audio: recordingsInNote(media.audio, withVerbPast),
    ...Object.fromEntries(
      prompts
        .filter((prompt) => shownFields.includes(prompt))
        .map((prompt) => [prompt, media.promptImages[prompt]]),
    ),
  };
}

/** Each new file the note will hold, once, to store before its fields can be composed. */
export function attachmentsToStore(media: MediaDraft, shown: MediaShown): NewAttachment[] {
  const all = Object.values(attachmentsReachingNote(media, shown))
    .flat()
    .filter((attachment) => attachment.kind === 'new');
  return all.filter(
    ({ filename }, index) => all.findIndex((a) => a.filename === filename) === index,
  );
}

/**
 * Every field as Anki will hold it: a shown field's edit, else what composition gives it,
 * followed by its media under the names Anki holds them as: a new file's from `storedAs`, which
 * maps each name requested to the one Anki used.
 */
export function noteFields({
  composed,
  edits,
  shownFields,
  withVerbPast = false,
  media,
  storedAs = new Map(),
}: {
  composed: FieldValues;
  edits: FieldValues;
  shownFields: readonly FieldKey[];
  withVerbPast?: boolean;
  media?: MediaDraft;
  storedAs?: ReadonlyMap<string, string>;
}): Record<string, string> {
  function storedName(attachment: Attachment): string {
    if (attachment.kind === 'stored') return attachment.filename;
    const name = storedAs.get(attachment.filename);
    if (name === undefined) throw new Error(`${attachment.filename} was never stored`);
    return name;
  }
  const attachments =
    media === undefined ? {} : attachmentsReachingNote(media, { shownFields, withVerbPast });
  const mediaHtml: FieldValues = Object.fromEntries(
    Object.entries(attachments).map(([field, list]) => {
      const names = list.map(storedName);
      return [
        field,
        field === 'audio' ? names.map(soundToAnkiField).join('') : imagesToAnkiFieldHtml(names),
      ];
    }),
  );

  // A hidden field gets only what composition gives it, so an edit made under another part of
  // speech, such as forms typed for a number before switching to noun, never reaches Anki.
  return toAnkiFields((field) => {
    const edit = shownFields.includes(field) ? edits[field] : undefined;
    const text = edit === undefined ? composed[field] : textareaToAnkiFieldHtml(edit);
    return `${text ?? ''}${mediaHtml[field] ?? ''}`;
  });
}
