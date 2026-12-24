import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { toDefectiveKey } from '@anki-hebrew/hebrew/normalize.ts';
import type { CardInputsDraft } from './inputs.ts';
import { type PrefillChoices, prefillBlanks, prefillDraft } from './prefill.ts';

/** The dictionary entry the inputs were last filled from, and what undoes it. */
export type EntryPick = {
  candidate: DictionaryCandidate;
  choices: PrefillChoices;
  // Meanings too, since one entry's definitions are wrong for another.
  before: CardInputsDraft;
  filledWord: string;
};

/** `before` filled from `candidate`: only its blanks while `editing` a note. */
export function pickEntry(
  before: CardInputsDraft,
  candidate: DictionaryCandidate,
  { editing }: { editing: boolean },
): { inputs: CardInputsDraft; picked: EntryPick } {
  const { draft, choices } = (editing ? prefillBlanks : prefillDraft)(before, candidate);
  return { inputs: draft, picked: { candidate, choices, before, filledWord: draft.word } };
}

/**
 * The inputs without the entry's values once `word`, typed after the pick, is another word, which
 * the entry's forms don't fit. `undefined` while `word` still fits the entry.
 */
export function inputsForAnotherWord(
  { before, filledWord }: EntryPick,
  word: string,
): CardInputsDraft | undefined {
  return stillSpellsEntry(word, filledWord) ? undefined : { ...before, word };
}

// Retyping keeps the entry while the word still spells it, ignoring ו and י, as when `אוירון` is
// written `אווירון`. Typing into a word the entry left blank, like an infinitive it gives only
// pointed, keeps it too.
function stillSpellsEntry(word: string, filledWord: string): boolean {
  return filledWord === '' || toDefectiveKey(word) === toDefectiveKey(filledWord);
}
