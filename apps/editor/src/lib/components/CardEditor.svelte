<script lang="ts">
import { onMount, untrack } from 'svelte';
import type { ClaudeAccess } from '@anki-hebrew/claude/client.ts';
import type { Suggestions } from '@anki-hebrew/card/claude-requests.ts';
import {
  type AnkiStatus,
  ankiStatusProblem,
  fetchAnkiStatus,
  fieldOrder,
  fetchNote,
  fetchSameMeaningNotes,
  type LoadedNote,
} from '#lib/api/anki.ts';
import type { DictionaryCandidate } from '@anki-hebrew/dictionary/types.ts';
import { fetchDictionaryLookup } from '#lib/api/dictionary.ts';
import { errorMessage } from '#lib/api/http.ts';
import { composeFields } from '@anki-hebrew/card/compose.ts';
import { filledMeanings } from '@anki-hebrew/card/meanings.ts';
import {
  type CardDraft,
  changedBeyondWord,
  emptyCardDraft,
  isUntouched,
  stillNeeded,
} from '@anki-hebrew/card/draft.ts';
import { examplesWithoutWord } from '@anki-hebrew/card/checks/examples.ts';
import { examplesToAnkiFieldHtml } from '@anki-hebrew/card/examples.ts';
import { attachmentsChange } from '@anki-hebrew/card/changed-from.ts';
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
  undoPrefill,
} from '@anki-hebrew/card/prefill.ts';
import { suggestBlocker, suggestRequest } from '@anki-hebrew/card/suggestions.ts';
import { verbMeaningsRequest } from '@anki-hebrew/card/verb-meaning-suggestions.ts';
import { GROUP_HELP } from '#lib/field-help.ts';
import { buildLinkUrl, LINKS } from '#lib/links.ts';
import { type FieldKey, type PartOfSpeech, shownFieldGroups } from '@anki-hebrew/anki/note-type.ts';
import { afterTypingPauses } from '#lib/typing-pause.ts';
import ClaudeStatus from './ClaudeStatus.svelte';
import ConnectionStatus from './ConnectionStatus.svelte';
import FieldGroup from './fields/FieldGroup.svelte';
import SuggestButton from './fields/SuggestButton.svelte';
import GrammarInputs from './grammar/GrammarInputs.svelte';
import AudioInputs from './media/AudioInputs.svelte';
import ImagesInput from './media/ImagesInput.svelte';
import ClaudeVerbMeanings from './meanings/ClaudeVerbMeanings.svelte';
import MeaningsInput from './meanings/MeaningsInput.svelte';
import PrepositionHelp from './meanings/PrepositionHelp.svelte';
import PartOfSpeechInput from './PartOfSpeechInput.svelte';
import SaveBar from './save/SaveBar.svelte';
import ChangedFrom from './ui/ChangedFrom.svelte';
import Checkbox from './ui/Checkbox.svelte';
import LinkChip from './ui/LinkChip.svelte';
import Section from './ui/Section.svelte';
import TextInput from './ui/TextInput.svelte';
import DeckCheck from './word/DeckCheck.svelte';
import DictionaryEntries from './word/DictionaryEntries.svelte';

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
// An empty card would list every starred field, which the stars already mark.
const stillNeededMessage = $derived.by(() => {
  if (isUntouched(draft)) return 'Fill in the starred fields.';
  const needed = stillNeeded(draft);
  return needed.length === 0 ? undefined : `Still needed: ${needed.join(', ')}`;
});

// Once an entry is picked, the word it filled in isn't looked up again.
const lookupWord = $derived(picked === undefined ? draft.inputs.word.trim() : '');
// `{#await}` shows only the latest promise, so an older lookup's reply never lands.
const lookup = $derived(
  lookupWord === ''
    ? undefined
    : afterTypingPauses(
        lookupWord,
        () => lookupWord,
        () => fetchDictionaryLookup(lookupWord),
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
          (await fetchSameMeaningNotes(meanings, deckWords)).filter(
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

// Back to the word as typed, so its entries are offered again.
function unpick() {
  if (picked === undefined) return;
  draft.inputs = undoPrefill($state.snapshot(draft.inputs), picked.before);
  picked = undefined;
}

// Another word, which the entry's forms don't fit.
function retype() {
  if (picked === undefined || stillSpellsEntry(draft.inputs.word, picked.filledWord)) return;
  draft.inputs = {
    ...undoPrefill($state.snapshot(draft.inputs), picked.before),
    word: draft.inputs.word,
  };
  picked = undefined;
}

function setEdit(field: FieldKey, value: string) {
  draft.edits[field] = value;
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
  if (heldNote !== undefined) onopennote?.(await fetchNote(heldNote.noteId));
}

async function checkAnki() {
  ankiStatus = undefined;
  try {
    ankiStatus = await fetchAnkiStatus();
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
  <header class="flex flex-wrap items-center justify-between gap-4">
    <div class="flex flex-wrap items-center gap-4">
      {#if editedWord === undefined}
        <h1>New word</h1>
      {:else}
        <h1>Editing <bdi lang="he">{editedWord}</bdi></h1>
        <button type="button" onclick={onnextcard}>Start a new word</button>
      {/if}
    </div>
    <ClaudeStatus access={claude} />
    <ConnectionStatus status={ankiStatus} problem={ankiProblem} onrecheck={checkAnki} />
  </header>

  <!-- The word comes first, because it is all the lookups need, and picking a dictionary entry
       chooses the part of speech, which decides what the meanings and grammar below ask for. -->
  <Section title="Word">
    <div class="grid items-start gap-4 sm:grid-cols-2">
      <TextInput
        label={wordLabel(draft.inputs, 'without')}
        lang="he"
        takesFocus={note === undefined}
        choices={choices.word}
        held={marked?.inputs.word}
        bind:value={draft.inputs.word}
        oninput={retype}
      />
    </div>
    <DeckCheck
      words={deckWords}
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
  </Section>

  <Section title="Part of speech">
    <PartOfSpeechInput
      bind:partOfSpeech={draft.inputs.partOfSpeech}
      held={marked && (marked.inputs.partOfSpeech ?? '')}
      offered={choices.partOfSpeech}
      unoffered={unoffered.partOfSpeech}
    />
  </Section>

  <Section title="Meanings">
    {#if prepositions !== undefined}
      <PrepositionHelp suggested={prepositions.suggested} />
    {/if}
    <MeaningsInput
      bind:meanings={draft.inputs.meanings}
      held={marked?.inputs.meanings}
      {prepositions}
    />
    {#if prepositions !== undefined && claudeReady}
      <ClaudeVerbMeanings
        request={verbMeaningsRequest(
          {
            word: draft.inputs.word,
            pointed: draft.inputs.wordPointed,
            meanings: draft.inputs.meanings,
          },
          picked?.candidate,
        )}
        onuse={(used) => (draft.inputs.meanings = used)}
        {onclaudeoff}
      />
    {/if}
  </Section>

  <Section title="Grammar">
    {#snippet actions()}
      <LinkChip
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
      {@render fieldGroup(grammarFields, draft.inputs.partOfSpeech)}
    {/if}
  </Section>

  <Section title="Media">
    <div class="space-y-2">
      <ChangedFrom
        label="Images"
        change={attachmentsChange(marked?.media.images, draft.media.images, 'image')}
        quoted={false}
        onrestore={() => (draft.media.images = [...baseline.media.images])}
      >
        <ImagesInput
          label="Images"
          required={draft.media.images.length === 0 && !draft.media.noImage}
          bind:images={draft.media.images}
        >
          <!-- A card usually has one image per meaning, so each meaning gets its own search. -->
          {#snippet links()}
            {#each meanings.length === 0 ? [''] : meanings as meaning, index (index)}
              <LinkChip
                label={meaning || LINKS['images-en'].label}
                url={buildLinkUrl(LINKS['images-en'], meaning)}
                blankInput="meaning"
              />
            {/each}
            <LinkChip
              label={draft.inputs.word.trim() || LINKS['images-he'].label}
              url={buildLinkUrl(LINKS['images-he'], draft.inputs.word)}
              blankInput={INPUT_NAMES.word}
              lang="he"
            />
          {/snippet}
          <!-- The human's say that this word has no image worth finding. -->
          {#if draft.media.images.length === 0}
            <span class="ml-auto text-sm text-neutral-400">
              <Checkbox label="No image for this word" bind:checked={draft.media.noImage} />
            </span>
          {/if}
        </ImagesInput>
      </ChangedFrom>
      <AudioInputs
        bind:audio={draft.media.audio}
        held={marked?.media.audio}
        word={{ unpointed: draft.inputs.word, pointed: draft.inputs.wordPointed }}
        verbPast={withVerbPast
          ? { unpointed: draft.inputs.verb.unpointedPast, pointed: draft.inputs.verb.past }
          : undefined}
      />
    </div>
  </Section>

  {#snippet fieldGroup(fields: readonly FieldKey[], partOfSpeech: PartOfSpeech)}
    <FieldGroup
      {fields}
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
      <Section
        title={group}
        description={GROUP_HELP[group]}
        actions={group === 'Hints and examples' && claudeReady ? suggest : undefined}
      >
        {@render fieldGroup(fields, partOfSpeech)}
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
    ankiBlocker={ankiStatus === undefined ? 'Checking Anki…' : ankiProblem}
    inputsBlocker={stillNeededMessage}
    partOfSpeech={draft.inputs.partOfSpeech}
  />
</main>
