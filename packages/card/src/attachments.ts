// A card's images and recordings, as the editor holds them before and after Anki stores them.

/** A file ready for Anki, under the name it asks for. */
export type NewAttachment = {
  kind: 'new';
  filename: string;
  blob: Blob;
  // A recording found in Downloads for the spelling typed. It is found again the same way, so
  // dropping it loses nothing the human did.
  foundInDownloads?: true;
};

/** A file already in Anki's media folder, under the name Anki stored it as. */
export type StoredAttachment = { kind: 'stored'; filename: string };

export type Attachment = NewAttachment | StoredAttachment;

export type RecordedForm = 'word' | 'verbPast';
