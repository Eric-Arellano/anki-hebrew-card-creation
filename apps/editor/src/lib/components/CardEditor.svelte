<script lang="ts">
import { onMount, tick, untrack } from 'svelte';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { Suggestions } from '@anki-hebrew/card/ai/requests.ts';
import { readOnlyAnki, type LoadedNote } from '#lib/api/anki.ts';
import { openNote } from '#lib/anki/notes.ts';
import { findSameMeaningNotes } from '#lib/anki/same-meaning-notes.ts';
import { type AnkiStatus, ankiStatusProblem, fieldOrder, getAnkiStatus } from '#lib/anki/status.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { lookUp } from '@anki-hebrew/dictionary/lookup.ts';
import { dictionaryIndex } from '#lib/api/dictionary.ts';
import { errorMessage } from '#lib/api/http.ts';
import { composeFields } from '@anki-hebrew/card/compose.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings.ts';
import {
  type CardDraft,
  changedBeyondWord,
  emptyCardDraft,
  isUntouched,
  neededName,
  stillNeeded,
} from '@anki-hebrew/card/draft.ts';
import { examplesWithoutWord } from '@anki-hebrew/card/checks/examples.ts';
import { examplesToAnkiFieldHtml } from '@anki-hebrew/card/examples.ts';
import { draftFromNote, type NoteDraft } from '@anki-hebrew/card/from-note.ts';
import { wordUsage } from '@anki-hebrew/card/parts-of-speech/forms.ts';
import { attachmentsToStore, noteFields } from '@anki-hebrew/card/to-note.ts';
import {
  type CardInputsDraft,
  completeInputs,
  draftRoot,
  holdsVerbPast,
  INPUT_NAMES,
  wordLabel,
} from '@anki-hebrew/card/inputs.ts';
import {
  type PrefillChoices,
  prefillBlanks,
  prefillDraft,
  stillSpellsEntry,
} from '@anki-hebrew/card/prefill.ts';
import { suggestBlocker, suggestRequest } from '@anki-hebrew/card/ai/suggest.ts';
import { verbMeaningsRequest } from '@anki-hebrew/card/ai/verb-meanings.ts';
import { GROUP_HELP } from '#lib/field-help.ts';
import { inputId } from '#lib/input-ids.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import {
  type FieldKey,
  type PartOfSpeech,
  shownFieldGroups,
  VARIANT_ANSWERS,
  type VariantPrompt,
} from '@anki-hebrew/anki/note-type.ts';
import { hasHebrewLetters, hasLatinLetters } from '@anki-hebrew/hebrew/letters.ts';
import { afterTypingPauses } from '#lib/typing-pause.ts';
import FieldGroup from './fields/FieldGroup.svelte';
import SuggestButton from './fields/SuggestButton.svelte';
import GrammarInputs from './grammar/GrammarInputs.svelte';
import Header from './header/Header.svelte';
import MediaSection from './media/MediaSection.svelte';
import MeaningsSection from './meanings/MeaningsSection.svelte';
import PartOfSpeechInput from './PartOfSpeechInput.svelte';
import SaveBar, { type InputsBlocker } from './save/SaveBar.svelte';
import ExternalLink from './ui/ExternalLink.svelte';
import Section from './ui/Section.svelte';
import TextInput from './ui/TextInput.svelte';
import DeckCheck from './word/DeckCheck.svelte';
import DictionaryEntries from './word/DictionaryEntries.svelte';
import InfinitiveChoices from './word/InfinitiveChoices.svelte';

let {
  note,
  claude,
  onclaudeoff,
  onnextcard,
  onopennote,
}: {
  // The note this editor edits, or `undefined` for a new one. Read once, since the page remounts
  // the editor for each card.
  note?: LoadedNote;
  claude: ClaudeAccess;
  // Called when a reply says Claude can no longer answer, such as at a spend limit.
  onclaudeoff?: (access: ClaudeAccess) => void;
  onnextcard?: () => void;
  onopennote?: (note: LoadedNote) => void;
} = $props();

function startingDraft(): NoteDraft {
  return note === undefined ? { ...emptyCardDraft(), unoffered: {} } : draftFromNote(note.fields);
}

const { unoffered, ...start } = startingDraft();
const editedWord =
  untrack(() => note) === undefined ? undefined : start.inputs.wordPointed || start.inputs.word;
const pageTitle = `${editedWord === undefined ? 'New word' : `Editing ${editedWord}`} · Hebrew card helper`;
// The note as Anki last answered with it: as loaded, then as each save left it.
let heldNote: LoadedNote | undefined = $state.raw(untrack(() => note));
// A state proxy never writes back to `start`, so it stays what the editor began with.
let draft: CardDraft = $state(start);
// The draft as Anki last held it, which changes are marked against: `start`, then as each save
// left it, so the markers clear after a save.
let baseline: CardDraft = $state.raw(start);
// Only while there is a note in Anki to differ from.
const marked = $derived(heldNote === undefined ? undefined : baseline);
// The dictionary entry the inputs were last filled from, until the human types another word. The
// inputs from before, and the word the entry filled in, are what undo it.
let picked:
  | {
      candidate: DictionaryCandidate;
      choices: PrefillChoices;
      before: CardInputsDraft;
      filledWord: string;
    }
  | undefined = $state.raw();
// `undefined` while Anki is being checked.
let ankiStatus: AnkiStatus | undefined = $state.raw();
let suggested: Suggestions = $state.raw({});

// Composition waits for every input, since each one shapes it. The fields shown depend only on
// the part of speech, in the order Anki's note type holds them.
const completed = $derived(completeInputs(draft.inputs));
const composed = $derived(completed === undefined ? {} : composeFields(completed));
const shownGroups = $derived(
  draft.inputs.partOfSpeech === undefined
    ? []
    : shownFieldGroups(fieldOrder(ankiStatus), draft.inputs.partOfSpeech),
);
const shownFields = $derived(shownGroups.flatMap((group) => group.fields));
// The `Grammar` group sits with the word's forms, in their own section.
const grammarFields = $derived(shownGroups.find(({ group }) => group === 'Grammar')?.fields ?? []);
const sectionGroups = $derived(shownGroups.filter(({ group }) => group !== 'Grammar'));
const withVerbPast = $derived(holdsVerbPast(draft.inputs));
const attachments = $derived(attachmentsToStore(draft.media, { shownFields, withVerbPast }));
const ankiProblem = $derived(ankiStatus && ankiStatusProblem(ankiStatus));
const inputsBlocker = $derived.by((): InputsBlocker | undefined => {
  if (isUntouched(draft)) return { kind: 'untouched' };
  const needed = stillNeeded(draft);
  if (needed.length === 0) return undefined;
  const inputs = needed.map((input) => ({ input, name: neededName(input, draft.inputs) }));
  return { kind: 'needed', inputs };
});

// English, or Hebrew spelled in English letters. Neither lookup could find it, and "no entry" would
// send the learner on to make a card from it.
const needsHebrewLetters = $derived(
  hasLatinLetters(draft.inputs.word) && !hasHebrewLetters(draft.inputs.word),
);
// Once an entry is picked, the word it filled in isn't looked up again.
const lookupWord = $derived(
  picked === undefined && !needsHebrewLetters ? draft.inputs.word.trim() : '',
);
// `{#await}` shows only the latest promise, so an older lookup's reply never lands.
const lookup = $derived(
  lookupWord === ''
    ? undefined
    : afterTypingPauses(
        lookupWord,
        () => lookupWord,
        () => lookUp(lookupWord, dictionaryIndex),
      ),
);
const choices = $derived(picked?.choices ?? {});
// A verb's every meaning takes a preposition. The dictionary names them for few verbs, and for the
// entry, not for a meaning.
const prepositions = $derived(
  draft.inputs.partOfSpeech !== 'verb'
    ? undefined
    : {
        suggested:
          picked?.candidate.partOfSpeech === 'verb' ? picked.candidate.verb.prepositions : [],
      },
);
const deckWords = $derived([draft.inputs.word, ...(picked ? [picked.candidate.title] : [])]);
const meanings = $derived(filledMeanings(draft.inputs.meanings).map(({ english }) => english));
const sameMeaningQuery = $derived(JSON.stringify([meanings, deckWords]));
// `meanings` is a new array whenever any meaning changes, its preposition included, so the search
// reads only these two synchronously, which change only when the search would.
const hasMeaning = $derived(meanings.length > 0);
const sameMeaningSearch = $derived(
  !hasMeaning
    ? undefined
    : afterTypingPauses(
        sameMeaningQuery,
        () => sameMeaningQuery,
        async () =>
          // The note being edited, with its word retyped, would otherwise list itself.
          (await findSameMeaningNotes(readOnlyAnki, meanings, deckWords)).filter(
            (found) => found.noteId !== note?.noteId,
          ),
      ),
);
const replacesDraft = $derived(changedBeyondWord(baseline, draft));
const claudeReady = $derived(claude.kind === 'ready');

// While editing, a pick fills only what the note leaves blank, rather than starting a new one.
function pick(candidate: DictionaryCandidate) {
  const before = $state.snapshot(draft.inputs);
  const prefill = (note === undefined ? prefillDraft : prefillBlanks)(before, candidate);
  draft.inputs = prefill.draft;
  picked = { candidate, choices: prefill.choices, before, filledWord: prefill.draft.word };
}

// Back to the inputs as they were before the pick, Meanings too, since one entry's definitions are
// wrong for another. The word as typed offers its entries again.
function unpick() {
  if (picked === undefined) return;
  draft.inputs = picked.before;
  picked = undefined;
}

// Another word, which the entry's forms don't fit.
function retype() {
  if (picked === undefined || stillSpellsEntry(draft.inputs.word, picked.filledWord)) return;
  draft.inputs = { ...picked.before, word: draft.inputs.word };
  picked = undefined;
}

// Most words use neither variant, so each waits behind a button. Whatever writes into one shows it
// for good: a held note, typing, or the plural hint, the last two through `setEdit`. Emptying it
// again never pulls a field out from under the cursor.
const VARIANT_PROMPTS = ['variant1Prompt', 'variant2Prompt'] as const;
function variantFields(prompt: VariantPrompt): FieldKey[] {
  return [prompt, VARIANT_ANSWERS[prompt]];
}
// How many variants show, the first before the second.
let variantsShown = $state(
  VARIANT_PROMPTS.findLastIndex(
    (prompt) =>
      variantFields(prompt).some((field) => (start.edits[field] ?? '').trim() !== '') ||
      start.media.promptImages[prompt].length > 0,
  ) + 1,
);
const hiddenVariantFields = $derived(VARIANT_PROMPTS.slice(variantsShown).flatMap(variantFields));

async function showVariant() {
  const prompt = VARIANT_PROMPTS[variantsShown];
  variantsShown += 1;
  await tick();
  if (prompt !== undefined) document.getElementById(inputId(prompt))?.focus();
}

function setEdit(field: FieldKey, value: string) {
  draft.edits[field] = value;
  if (value.trim() === '') return;
  const variant = VARIANT_PROMPTS.findIndex((prompt) => variantFields(prompt).includes(field));
  if (variant >= variantsShown) variantsShown = variant + 1;
}

function ankiFields(storedAs: ReadonlyMap<string, string>) {
  return noteFields({
    composed: {
      ...composed,
      examples: examplesToAnkiFieldHtml(
        draft.examples,
        wordUsage(draft.inputs, draft.edits.forms ?? ''),
      ),
    },
    edits: draft.edits,
    shownFields,
    withVerbPast,
    media: draft.media,
    storedAs,
  });
}

function saved(note: LoadedNote) {
  heldNote = note;
  baseline = $state.snapshot(draft);
}

async function loadAgain() {
  if (heldNote !== undefined) onopennote?.(await openNote(readOnlyAnki, heldNote.noteId));
}

async function checkAnki() {
  ankiStatus = undefined;
  try {
    ankiStatus = await getAnkiStatus(readOnlyAnki);
  } catch (error) {
    ankiStatus = { kind: 'error', message: errorMessage(error) };
  }
}

onMount(checkAnki);
</script>

<svelte:head>
  <title>{pageTitle}</title>
</svelte:head>

<!-- No bottom padding, so the sticky save bar comes to rest on the window's edge. -->
<main class="mx-auto max-w-240 space-y-6 px-4 pt-4">
  <Header
    word={draft.inputs.wordPointed.trim() === '' ? draft.inputs.word : draft.inputs.wordPointed}
    {meanings}
    editing={editedWord !== undefined}
    {claude}
    {ankiStatus}
    {ankiProblem}
    onrecheck={checkAnki}
    {onnextcard}
  />

  <!-- The word comes first, because it is all the lookups need, and picking a dictionary entry
       chooses the part of speech, which decides what the meanings and grammar below ask for. -->
  <Section title="Word">
    <div class="grid items-start gap-4 sm:grid-cols-2">
      <div class="grid content-start gap-1">
        <TextInput
          id={inputId('word')}
          label={wordLabel(draft.inputs, 'without')}
          lang="he"
          takesFocus={note === undefined}
          choices={choices.word}
          held={marked?.inputs.word}
          bind:value={draft.inputs.word}
          oninput={retype}
        />
        {#if picked !== undefined && choices.infinitives !== undefined}
          <InfinitiveChoices
            label={wordLabel(draft.inputs, 'without')}
            verb={picked.candidate.pointed ?? picked.candidate.title}
            infinitives={choices.infinitives}
            bind:word={draft.inputs.word}
            bind:wordPointed={draft.inputs.wordPointed}
          />
        {/if}
      </div>
    </div>
    {#if needsHebrewLetters}
      <p>Type the word in Hebrew letters, like <bdi lang="he">כלב</bdi>.</p>
    {/if}
    <DeckCheck
      words={needsHebrewLetters ? [] : deckWords}
      root={draftRoot(draft.inputs)}
      editingNoteId={note?.noteId}
      {replacesDraft}
      onopen={(opened) => onopennote?.(opened)}
    />
    <DictionaryEntries
      word={draft.inputs.word}
      verbPast={withVerbPast ? draft.inputs.verb.unpointedPast : undefined}
      {lookup}
      picked={picked?.candidate}
      editing={note !== undefined}
      startsOpen={start.inputs.partOfSpeech === undefined}
      onpick={pick}
      onunpick={unpick}
    />
    <!-- In the Word section, under Wiktionary's entries, since picking one chooses it. -->
    <PartOfSpeechInput
      bind:partOfSpeech={draft.inputs.partOfSpeech}
      held={marked && (marked.inputs.partOfSpeech ?? '')}
      offered={choices.partOfSpeech}
      unoffered={unoffered.partOfSpeech}
    />
  </Section>

  <MeaningsSection
    bind:meanings={draft.inputs.meanings}
    held={marked?.inputs.meanings}
    wiktionary={picked !== undefined && picked.candidate.definitions.length > 0
      ? {
          word: picked.candidate.pointed ?? picked.candidate.title,
          definitions: picked.candidate.definitions,
        }
      : undefined}
    {prepositions}
    verbMeanings={prepositions !== undefined && claudeReady
      ? verbMeaningsRequest(
          {
            word: draft.inputs.word,
            pointed: draft.inputs.wordPointed,
            meanings: draft.inputs.meanings,
          },
          picked?.candidate,
        )
      : undefined}
    {onclaudeoff}
  />

  <Section title="Grammar">
    {#snippet actions()}
      <ExternalLink
        label={LINKS.pealim.label}
        url={buildLinkUrl(LINKS.pealim, draft.inputs.word)}
        blankInput={INPUT_NAMES.word}
      />
    {/snippet}
    <GrammarInputs
      bind:inputs={draft.inputs}
      held={marked?.inputs}
      {choices}
      {unoffered}
      edits={draft.edits}
      {shownFields}
      onedit={setEdit}
    />
    {#if draft.inputs.partOfSpeech !== undefined && grammarFields.length > 0}
      {@render fieldGroup(grammarFields, draft.inputs.partOfSpeech, 'Grammar')}
    {/if}
  </Section>

  <MediaSection
    bind:media={draft.media}
    held={marked?.media}
    {meanings}
    word={{ unpointed: draft.inputs.word, pointed: draft.inputs.wordPointed }}
    verbPast={withVerbPast
      ? { unpointed: draft.inputs.verb.unpointedPast, pointed: draft.inputs.verb.past }
      : undefined}
  />

  {#snippet fieldGroup(fields: readonly FieldKey[], partOfSpeech: PartOfSpeech, title: string)}
    <FieldGroup
      {fields}
      {title}
      {partOfSpeech}
      edits={draft.edits}
      held={marked}
      word={draft.inputs.word.trim()}
      bind:examples={draft.examples}
      examplesWithoutWord={examplesWithoutWord({
        examples: draft.examples,
        inputs: draft.inputs,
        formsField: draft.edits.forms ?? '',
      })}
      {sameMeaningSearch}
      {suggested}
      onedit={setEdit}
      bind:promptImages={draft.media.promptImages}
    />
  {/snippet}

  {#if draft.inputs.partOfSpeech !== undefined}
    {@const partOfSpeech = draft.inputs.partOfSpeech}
    {@const request = suggestRequest(draft, partOfSpeech)}
    {#snippet suggest()}
      <SuggestButton
        {request}
        blocker={suggestBlocker(request, draft)}
        edits={draft.edits}
        examples={draft.examples}
        onedit={setEdit}
        onexamples={(examples) => (draft.examples = examples)}
        {onclaudeoff}
        bind:suggested
      />
    {/snippet}
    {#each sectionGroups as { group, fields } (group)}
      {@const shown = fields.filter((field) => !hiddenVariantFields.includes(field))}
      <Section
        title={group}
        description={GROUP_HELP[group]}
        actions={group === 'Hints and examples' && claudeReady ? suggest : undefined}
      >
        {#if shown.length > 0}
          {@render fieldGroup(shown, partOfSpeech, group)}
        {/if}
        {#if shown.length < fields.length}
          <button type="button" class="text-sm" onclick={showVariant}>
            {variantsShown === 0 ? '+ Add a variant' : '+ Another variant'}
          </button>
        {/if}
      </Section>
    {/each}
  {/if}

  <SaveBar
    {attachments}
    fieldsWith={ankiFields}
    {onnextcard}
    {heldNote}
    onsaved={saved}
    onloadagain={loadAgain}
    {claudeReady}
    {onclaudeoff}
    ankiBlocker={ankiStatus === undefined ? 'checking' : ankiProblem && 'problem'}
    {inputsBlocker}
    partOfSpeech={draft.inputs.partOfSpeech}
  />
</main>
