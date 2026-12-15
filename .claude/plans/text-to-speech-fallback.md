# Cards read the word aloud, with a recording optional

## Context

Forvo often has no recording of a word, or a poor one, but every card has the pointed word. Anki
reads a field aloud with the device's own voices through a `{{tts}}` tag in a card template, and
the niqqud tells the voice exactly how to say the word. Learners will share the deck, so this has
to work on whatever device each of them reviews on, not only on my Mac.

My own templates already speak (below). What's left is saying so, in the editor and `ABOUT.md`,
and getting the templates to new learners.

### What was established

- **Anki desktop on a Mac lists voices with `say -v '?'`** and names each `Apple_` plus the name
  `say` prints, spaces turned into underscores. Whatever `say` lists, Anki can use, including an
  "(Enhanced)" voice once downloaded. Siri voices are limited to Apple's own apps.
- **AnkiMobile uses the iPhone's voices.** Its manual says to download an Enhanced voice in
  Settings › Accessibility › VoiceOver › Speech › Voice. `{{tts-voices:}}` on a card lists the
  names it knows them by.
- **`voices=` takes a list, and Anki uses the first one the device has.** With none of them
  installed, Anki falls back to the first voice it finds for the language. So naming a voice a
  device lacks costs nothing.
- **With no `voices=`, my Mac played the plain Carmit, not the Enhanced one.** With both
  installed, `say -v '?'` lists `Carmit (Hebrew (Israel))` twice before `Carmit (Enhanced)`, and
  Anki takes the first.
- **Anki 26.9.4 keeps the niqqud.** A throwaway collection from the starter deck rendered
  `TTSTag(field_text='לָדַעַת', lang='he_IL', …)` for a note without audio, and only the
  `[sound:]` tag for a note with audio.
- **Listening is cheap and rarely failed.** From my reviews over 526 days, when 107 of my 111
  notes had a recording:

  | Card type  | Reviews | Again on review | Median time |
  | ---------- | ------- | --------------- | ----------- |
  | Reading    | 901     | 7.0%            | 9 s         |
  | Production | 917     | 27.4%           | 11 s        |
  | Listening  | 422     | 6.1%            | 5 s         |

- **My iPhone lists the Enhanced Carmit first**, as `Apple_carmit_(Enhanced)`, then
  `Apple_Carmit`, both `he-IL`. So AnkiMobile's fallback already picks the Enhanced voice, whether
  or not its name matches `voices=`. Its list ends each name with a stray `:Front`, a known bug.
- **A browser on my Mac sees the same voices.** Chromium's `speechSynthesis.getVoices()` lists
  `Carmit (Enhanced)` and `Carmit`, both `he-IL` and both `localService`.

## Decisions

- **Every card type speaks `Word pointed` when `Audio` is empty**, so a recording, when there is
  one, always wins: the Reading and Production backs, and the Listening front. The variant backs
  always speak their answer, which never has a recording. *Rejected: `Answer pointed`, because a
  noun's holds the agreeing טוב too.*
- **Every word gets a Listening card.** Which words had one used to depend on whether Forvo had a
  recording, which is arbitrary, and the card costs little. *Rejected: Listening for recordings
  only, because the computer voice turned out good, thanks to the niqqud.*
- **`voices=Apple_Carmit_(Enhanced)` on every `tts` tag.** A device without it falls back to its
  first Hebrew voice, as with no list at all, so naming it costs other learners nothing.
- **Recordings are optional, and the docs lead with the computer voice.** Forvo stays, because
  attaching a download takes no effort.
- **A verb's two recordings stay as they are.** With the word's recording but not the past's,
  the past goes unspoken; that is rare enough to leave.
- *Rejected: generating an MP3 with `say` in the app, because only a Mac has `say`, and learners
  may be on Windows.*

## PR 1: Lead with the computer voice

- The Audio box's hint in `AudioInputs.svelte` says a recording is optional.
- `ABOUT.md` says the cards read the word aloud, with a recording optional, and Listening is the
  word read aloud.
- `learner-onboarding.md` gives Studying a step for a better Hebrew voice.

## PR 2: Preview the computer voice in the editor

- While the Audio box is empty and the word has niqqud, a Listen button beside the hint says
  `Word pointed` with the browser's `speechSynthesis`, so the learner hears what Anki will say
  before deciding whether to attach a recording.
- Only a voice with `localService` set, for `he`. That keeps the no-third-party rule, since some
  browsers' voices, like Chrome's "Google" ones, are synthesized on a server. With no such voice,
  no button.
- Prefer the voice named `Carmit (Enhanced)`, which the templates name, then the first local
  Hebrew voice. The choice is a pure function, tested with plain voice objects.
- **Open:** where the pure function lives. `media/` is about attachments, so maybe a file of its
  own beside the top-level `apps/editor/src/lib/*.ts`.
- **Open:** whether the variants' answers get a Listen button too.

## PR 3: Re-export the starter deck with the new templates

- Run `refresh-showcase` for the export alone. Its sample notes all have recordings, so no
  screenshot changes.
- Until then, a learner who imports the starter deck gets the old, silent templates, and ABOUT.md
  overstates what their cards do.
- Deferred because the export needs the demo profile and my Anki quit.

## Verification

- `pnpm lint && pnpm check && pnpm test` for PRs 1 and 2.
- After PR 2, the Listen button speaks in Chrome and Safari on my Mac, and is absent with no local
  Hebrew voice.
- After PR 3, a fresh profile that imports the starter deck reads a word without a recording aloud
  on each card type, and a note without one gets a Listening card.

## Steps for me in Anki

- **Share the deck** as the README's "Sharing your deck" says, so my partner gets the templates.

## Later

- A page with screenshots for getting the Enhanced voice is PR 6 of `learner-onboarding.md`.

## Open

- **Open:** AnkiDroid and Windows aren't named in `voices=`, so they use their first Hebrew voice.
  Check once a learner reviews there.
