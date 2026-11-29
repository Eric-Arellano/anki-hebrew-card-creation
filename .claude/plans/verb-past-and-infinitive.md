# Verbs: the past beside the infinitive

## Context

A Hebrew verb has two stems. The past and the present share one, and the infinitive, future and
imperative share the other. In a regular verb the two look alike, כָּתַב beside לִכְתֹּב, but many
of the verbs a beginner meets first split them:

| Past, present | Infinitive, future, imperative |
|---|---|
| הָלַךְ, הוֹלֵךְ | לָלֶכֶת, אֵלֵךְ, לֵךְ |
| יָשַׁב, יוֹשֵׁב | לָשֶׁבֶת, אֵשֵׁב, שֵׁב |
| נָתַן, נוֹתֵן | לָתֵת, אֶתֵּן, תֵּן |
| נִכְנַס, נִכְנָס | לְהִכָּנֵס, אֶכָּנֵס |

Neither form predicts the other, so the deck drills both, the way Latin is learned as amo, amare.
Spoken Hebrew's "to say" splits along the same line between two verbs: אָמַר and אוֹמֵר, but
לְהַגִּיד and אַגִּיד. It stays one note, להגיד with the past אמר, because a note stands for the
meaning.

A verb goes by its infinitive (the reasons are in `src/lib/card/prefill.ts`). Its `Answer` is the
infinitive and then the past for "he", unpointed, `ללכת הלך`, and its `Answer pointed` is the same
with niqqud, `לָלֶכֶת הָלַךְ`, which every back shows (`composeVerbFields` in
`src/lib/card/parts-of-speech/verb.ts`). `Forms` holds only the present and future. A pu'al or
huf'al has no infinitive (`hasInfinitive` in `src/lib/hebrew/binyan.ts`), so its word is its past,
and it has neither past input. `Audio` holds one recording, found in Downloads by the word's
spelling (`AudioInput.svelte`).

## Decisions

- The note still goes by its infinitive: the `Word` field, the Reading card and the
  prepositions all stay as they are.
- The `Answer`, typed on the Production card, is the infinitive and then the past for "he",
  unpointed: `ללכת הלך`, as a noun's is `כלב טוב`. The one card drills the link between the two.
  It is hardest, and so reviewed most, for exactly the verbs that split.
- The Reading card shows the infinitive alone. Recognizing a form is easier than producing it, so
  once the past is typed on every Production review, it will be known when seen.
- The backs show `Answer pointed`, for how the answer sounds. The Listening back shows the
  unpointed `Answer` under it too, since nothing else on that card shows how the word is spelled;
  the Reading front and the Production typed-answer check already do.
- `Audio` holds a recording of each form, the infinitive's first. It plays on every back, and it
  is the only place the past is heard. The Listening front plays both.
- The present stays in `Forms`, unquizzed, since it follows from the past, as the future mostly
  follows from the infinitive. A variant holds what neither predicts, like אֶלְמַד, "I will
  learn", whose vowel isn't the one in לִלְמֹד.
- Root and binyan stay unquizzed, because the two forms show them. The deck check already lists
  the notes that share a root (`DeckCheck.svelte`).

*Rejected: the past as the note's word, because it only moves the split (לשבת can't be had from
ישב). Also, over a quarter of pasts share their spelling with another entry (Wiktionary has four
titled ישב), and "to go" would ask for a past.*
*Rejected: a "he went" variant on each verb that splits, because it drills the past against the
English rather than against ללכת, and it takes one of two variant slots. It would also ask a
beginner to judge which verbs split.*
*Rejected: a Reading card for the past, because the bare past is Hebrew's most ambiguous
spelling, and text shows הלכתי and הולכים, which neither card would show.*
*Rejected: both forms on the Reading front, because the card would pass on whichever form is
known better.*
*Rejected: both forms in `Word pointed`, because the app reads it as the headword, to check the
word's spelling, to choose its infinitive and to tell Claude.*

## The app changes, as PRs

### PR 1: a recording of each form

- The media's one `audio` becomes one per form: the word's and, for a verb with an infinitive,
  the past's, which is optional. `Audio` holds them in that order,
  `[sound:…ללכת.mp3][sound:…הלך.mp3]`, and Anki plays them in turn. `draftFromNote` reads a
  verb's two by their order. Today a field naming several
  recordings fills none.
- A second `AudioInput` for the past, with its own Forvo chip and Downloads lookup keyed by the
  `unpointedPast`. `forvoDownloadOf` already matches any word, so downloading both from Forvo
  attaches both with no typing.
- Paste and drop listen on the window today, "since a note has only one place for it". With two
  places, a drop on a recording's box attaches there. A paste or drop anywhere else goes to the
  one box still empty, and is refused, naming the boxes, when both are empty or both are full.

## In Anki, by the human

On the Listening card's Back Template, in Tools → Manage Note Types → Hebrew → Cards…, add the
unpointed answer under the pointed one, inside `{{#Answer pointed}}`:

```html
{{#Answer pointed}}
<div class="he pointed g-{{text:Gender}} pos-{{text:Part of speech}}" dir="rtl" lang="he">{{Answer pointed}}</div>
<div class="he chunk g-{{text:Gender}} pos-{{text:Part of speech}}" dir="rtl" lang="he">{{Answer}}</div>
{{/Answer pointed}}
```

After the PRs, re-save the 11 verbs still keyed by their past: אמר, כתב, ישב, דיבר, למד, עמד,
חשב, קרא, בא, רצה, ראה (read through AnkiConnect, 2026-11-26). Only אמר has a `Part of speech`.
Each becomes its infinitive, with a binyan, a preposition per meaning (Suggest meanings drafts the
lines), both pasts and a recording of each; ללכת joins them, and אמר becomes להגיד. Seven (ישב,
דיבר, למד, אמר, עמד, חשב, ראה) already hold the past's recording, because they were keyed by it.
A note saved before `Answer pointed` loads with its past blank, since the app no longer reads it
from `Forms`, so fill it again from the dictionary. Then reset reviews for the deck.

## Verification

- Each PR: `npm run lint && npm run check && npm test`, and `svelte-autofixer` on each Svelte
  file until it's clean. No test reaches the network or a real Anki.
- By hand under `npm run dev`: downloading both of Forvo's recordings for ללכת attaches both, in
  order. Nothing is added to Anki without the human clicking Add to deck.
