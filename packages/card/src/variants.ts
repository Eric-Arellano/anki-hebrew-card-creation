import { type FieldKey, VARIANT_ANSWERS, type VariantPrompt } from '@anki-hebrew/anki/note-type.ts';
import type { CardDraft } from './draft.ts';

/** Each variant by its prompt, the first before the second. */
export const VARIANT_PROMPTS = Object.keys(VARIANT_ANSWERS) as VariantPrompt[];

export function variantFields(prompt: VariantPrompt): FieldKey[] {
  return [prompt, VARIANT_ANSWERS[prompt]];
}

/** How many variants `draft` uses, counting a blank first one before a second in use. */
export function variantsUsed({ edits, media }: Pick<CardDraft, 'edits' | 'media'>): number {
  return (
    VARIANT_PROMPTS.findLastIndex(
      (prompt) =>
        variantFields(prompt).some((field) => (edits[field] ?? '').trim() !== '') ||
        media.promptImages[prompt].length > 0,
    ) + 1
  );
}
