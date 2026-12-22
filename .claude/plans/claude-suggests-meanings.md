# Make Meanings one list, which Claude improves and the learner chooses from

## Context

Picking a Wiktionary entry shows its definitions as checkboxes, in a box at the top of Meanings.
Checking one fills a row further down. For a verb, "Suggest meanings with Claude" then adds a second
list, whose checkboxes only mark what "Use these" will take. So one meaning can show in three
places, and each place behaves differently.

I tried giving both lists one box, and that showed a deeper problem: Claude was choosing which
meanings matter. For לאכול it left out "to consume, to use up", which I wanted. The box still
offered that definition as Wiktionary wrote it, but with no preposition, and the Claude button was
gone. Which meanings to learn is the learner's choice. Someone learning Torah wants the Biblical
sense of רחוב, and no rule would predict that.

What the learner needs is help with the rest:

- Wiktionary's definitions are long. Its "dog" runs to 24 words.
- Wiktionary almost never says which preposition goes with which meaning.
- Wiktionary has one "to write" where a card needs three lines: "to write", "to write to (someone)"
  and "to write about". Most verbs in my deck have a line like those that Wiktionary lacks.

## Decisions

A line is **on the card** when it is checked, or when the learner typed it.

### One list

- **Each meaning shows once.** An unchecked line is a checkbox and its text. Checking it turns the
  line into a row to edit in place, with the English, a verb's preposition and the arrows.
  Unchecking turns it back into text, and keeps any edits for the next time it is checked.
  *Rejected: a box of checkboxes above the rows, because each checked meaning shows twice, and
  editing its row leaves the two disagreeing.*
- **A line the learner typed has × instead of a checkbox.** So does each meaning of a note being
  edited. "+ Another meaning" adds such a line at the end.
- **The draft holds the whole list.** "Undo and choose another" then drops the entry's lines along
  with everything else the entry filled, and no code has to match a row to its checkbox by comparing
  English.
- **Only lines on the card count as the card's meanings.** The save bar, the same-meaning search and
  the "Was … Restore" markers never see an unchecked line.
- **A definition that a row already holds word for word isn't listed again.**
- **An entry's only definition starts checked**, as it does today. No other line does.

### What Claude does

- **Claude edits the list, and the learner chooses from it.** Every definition stays in the list.
  Archaic, Biblical and slang ones keep a label, like "(Biblical) open square, market". If Claude's
  answer skips a definition, its line stays as Wiktionary wrote it, so no reply can lose one.
  *Rejected: listing the rare senses under "Wiktionary's meanings Claude left out", because those
  lines have no preposition, and Claude guessed wrong about what matters.*
- **Everyday meanings come first.** That order and the labels are all the advice on what to pick.
- **For a verb, every line gets a preposition, checked or not.** Claude may also add a meaning that
  Wiktionary lacks when another preposition gives it, like "to look after" עַל for לשמור.
- **A definition that takes several prepositions becomes several lines.** If it was checked, only
  one of them is: the one with the preposition the learner chose, or else the first.
- **Claude never changes what the learner typed or chose.** It rewords a line only while the line
  still has Wiktionary's wording, and it fills a preposition only where none is chosen. The checked
  lines keep their order.
  *Rejected: swapping the learner's row for Claude's, and giving it back on unchecking, because the
  rule takes a page to explain.*
- **Where Claude disagrees with a chosen preposition, a note under the line says so.** A note also
  names another preposition that fits as well.
- **Claude combines definitions only when they say the same thing with the same preposition**, like
  ישב's two "to sit" definitions. That is rare: of Wiktionary's 756 verbs with several definitions,
  about eight have a true repeat. Sharing an English word isn't enough: טען has three "to load"
  definitions, for a truck, a gun and a file. A definition the learner has edited is never combined.
- **Claude doesn't write meanings for a word Wiktionary lacks.** With no entry picked, it works only
  on the verb meanings the learner typed. It fills in their prepositions, and offers a line for each
  other preposition worth learning.
- **Typing while Claude answers loses nothing.** The answer applies to the list as it is when the
  answer arrives. If the entry is no longer picked by then, the answer is dropped.

### What each line says

- **A reworded line shows its other wording, with a link that swaps the two.** Under Claude's
  wording it says: Wiktionary: "to settle, to establish a residence" · "Use this". After the swap,
  it offers Claude's wording the same way. A line whose wording Claude kept shows nothing. When one
  definition became several lines, only the first shows it.
- **A combined line lists the definitions it came from, as bullets**, under: Combines 3 of
  Wiktionary's meanings · "Separate". Separating gives each definition its own line, in short
  wording that Claude also wrote. They are checked if the combined line was.
  *Rejected: separating into Wiktionary's wording, because a learner who wants the finer card would
  then have to shorten it.*
- **Separated lines share a light frame, with the way back at its top**: Claude combined these 3 as
  "to take" · "Combine again". The frame shows which lines the link acts on. It shows only while
  those lines are next to each other, so moving another line between them hides it.
  *Rejected: "Combine again" under the last of the lines, because it reads as part of that line.*
- **No button undoes the whole answer.** Each line can go back to its own wording, an unwanted line
  stays unchecked, and "Undo and choose another" starts the entry over.
  *Rejected: "Undo" on the title line, because it is noise beside the links on each line.*

### The button

- **The button says "Improve with Claude".** It sits on the Meanings title line, as "Suggest with
  Claude" does in Hints and examples. Its tooltip says that it shortens the wording and, for a verb,
  fills in the prepositions.
  *Rejected: "Suggest meanings with Claude", because Claude no longer chooses any.*
- **The button shows only while Claude has something to do.** That means a definition Claude hasn't
  been asked about or, for a verb, a line on the card with no preposition. So the button goes once
  Claude answers, and comes back if the learner types another verb meaning.
- **Only a click asks Claude**, never picking an entry, because every call costs money and picks are
  often undone. With Claude off, Meanings never mentions it.
- **One request and one prompt serve every part of speech.** The prompt adds the preposition rules
  only for a verb.

## PR 1: Draw each meaning's row in a component of its own

A prefactor. No screenshot changes.

- Move one row out of `MeaningsInput.svelte`, with its markers and buttons, into
  `MeaningRow.svelte`. PR 3 draws that row inside the list.

## PR 2: Hold Wiktionary's definitions as lines of the draft

The layout stays the same, but a checkbox and its row become one line.

- In `packages/card/src/meanings.ts`, give the draft's meanings two kinds of line: one the learner
  typed, and one Wiktionary offers, which is checked or not. The type should leave no way to write
  an unchecked typed line.
- In `prefill.ts`, add the entry's definitions as offered lines, for a new word and for a note being
  edited.
- Have `filledMeanings` return only the lines on the card, since most code already reads meanings
  through it. The markers in `MeaningsInput.svelte` and the comparisons in `draft.ts` don't, so
  make them skip unchecked lines too.
- The box draws the offered lines, and the rows draw the lines on the card. A definition edited
  after checking now stays checked, so the test that says it unchecks has to change.
- "Use these" replaces every row today. Make it leave the offered lines in the list.

## PR 3: Make Meanings one list

- Draw all the lines in one list, with each line on the card as its `MeaningRow`. Remove
  `MeaningChoices.svelte` and `WiktionaryMeanings.svelte`. Move the preposition help below the list.
- The arrows skip unchecked lines, and trade places with the next line on the card.
- Keep keyboard focus on the checkbox when checking it changes its line. Name each checkbox after
  its meaning, checked or not.
- Take screenshots, at both widths, of: nothing checked, some checked, לקחת's eight definitions, and
  a note being edited with an entry picked.

## PR 4: Share one Claude button and its status line

A prefactor, except that the verb's button moves.

- `SuggestButton.svelte` and `ClaudeVerbMeanings.svelte` each draw the same things: the button, why
  it is disabled, "Asking Claude…", and a failure with its details to copy. Move those into one
  component in `ui/`.
- Move the verb's button to the Meanings title line. Claude's list stays where it is until PR 5.

## PR 5: Have Claude improve a verb's list in place

- Replace `proposedVerbMeanings` and the functions around it with one pure function that applies
  Claude's answer to the list, by the rules in Decisions. Most of the tests go here:
  - a definition Claude skips;
  - a checked definition that becomes several lines;
  - a line edited or removed while Claude answers;
  - a chosen preposition that Claude disagrees with;
  - the order of the checked lines.
- Remove `ClaudeVerbMeanings.svelte`, and with it "Use these", "Dismiss" and the messages about
  changed meanings. Rename the button "Improve with Claude".
- Under each line, show its other wording, or the bullets for a combined line. The links to act on
  them come later: "Use this" in PR 6, and "Separate" in PR 8.
- Update what names the old controls: the example label in `AGENTS.md` § What the editor says, the
  message `learner-onboarding.md` quotes, the site's home page and the README. Recapture the
  showcase with `/refresh-showcase`.
- Take the אמר scenario from the `claude-meanings-in-one-list` branch. Its recorded reply is already
  on `main`.

## PR 6: Swap a line between Wiktionary's wording and Claude's

- Each reworded line holds both wordings, and which one it is using. "Use this" swaps the English,
  and leaves the preposition and the check alone.
- An edit belongs to the wording it was made in, so swapping away and back keeps it.

## PR 7: Ask Claude to keep every meaning

This changes the prompt, what Claude answers with, and the eval, but no component. Until it lands, a
definition Claude skips shows as Wiktionary wrote it.

- Ask for every definition, everyday ones first. Uncommon ones keep their label, or get one where
  Wiktionary gives none.
- Say when to combine definitions, and ask for a short wording of each one combined, which PR 8
  shows.
- For a line the learner wrote, ask only for its preposition, any line another preposition deserves,
  and a note.
- In `apps/editor/evals/claude/`, grade that the answer accounts for every definition, in place of
  today's `leftOut`. Add cases with Wiktionary's real definitions:
  - ישב and פגש, which should combine;
  - טען and לקחת, which mostly shouldn't;
  - אכל, whose three definitions all need a preposition.
- Record the replies in `tests/fixtures/claude/` again, since their shape changes. Ask first,
  because recording and the eval both cost money.
- The new replies are longer, so check the cost shown on the button against them.

## PR 8: Separate a combined meaning, and combine it again

- Add "Separate", "Combine again" and the frame, by the rules in Decisions. Work out from the list
  whether separated lines are still next to each other, rather than storing it.
- Add a sandbox scenario for a verb with a true repeat, with screenshots of it combined and
  separated. Its reply has to come from the real API, so ask first, and record it with PR 7's.

## PR 9: Rename "verb meanings" to "meanings"

A prefactor, so that PR 10's diff shows only new behaviour.

- Rename the request's types, the modules in `lib/ai/`, the pure functions, the eval and the fixtures.

## PR 10: Have Claude improve every part of speech's meanings

- Add the part of speech to the request. For a word that isn't a verb, the prompt leaves out the
  prepositions and the English "to", and a meaning has no preposition.
- Show the button for every part of speech. With no entry picked, only a verb gives Claude something
  to do.
- Add eval cases:
  - כלב, for its long definition;
  - רחוב, for its Biblical sense;
  - כסף, whose everyday "money" Wiktionary lists second;
  - an adjective.
- Add a sandbox scenario and screenshots for a noun. Its reply has to come from the real API, so ask
  first.
- Update the site's home page, the README, and the privacy page's list of what goes to Anthropic.

## Verification

- For each PR, run `pnpm lint && pnpm check && pnpm test` and `pnpm test:screenshots`.
- In `pnpm sandbox` without a key, make a noun and a verb from Wiktionary's list alone. Meanings
  never mentions Claude.
- In `pnpm sandbox` with a verb's scenario, check one definition, edit another and choose a
  preposition, then click "Improve with Claude". All three are still as they were, and every
  definition is in the list.
- Using only the keyboard, check a meaning, edit it, move it and uncheck it.
- Run `pnpm eval` only after asking, since it costs money.
