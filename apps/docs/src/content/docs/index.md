---
title: Anki Hebrew Card Creation
description: A Hebrew flashcard deck, and an editor that fills in its cards for you.
---

A Hebrew flashcard deck, and an editor that fills in its cards for you.

## tl;dr

[Anki](https://apps.ankiweb.net/) is a flashcard app that schedules itself: it shows each card
just before you would forget it, so a few minutes a day keeps thousands of words fresh. However, making good Hebrew cards is slow and complex.

This project is two things:

- **A deck design** that drills what learners of Hebrew actually forget: reading without vowel
  points, a noun's gender, and which past tense goes with which infinitive.
- **An editor** that makes those cards. Type a word, and it looks it up in an offline copy of
  Wiktionary, fills in what it's sure of, and adds the note to Anki when you click.

![The editor with the noun חתול typed in. The headline shows the pointed חָתוּל and "cat". A box
says it was filled in from Wiktionary, with its pointed spelling, root and meaning; Noun is
selected. A second box lists Wiktionary's meaning "cat", checked, and the English meaning reads
"cat".](../../assets/showcase/hero.png)

## The cards

Each word becomes up to five cards, each asking something different.

Every card reads the Hebrew aloud. Anki uses your computer's or phone's own Hebrew voice, and the
niqqud tells it exactly how to say the word. A recording of a person is optional. On a Mac or an
iPhone, download the Enhanced Carmit voice in Accessibility settings for a more natural sound.

**Reading**: the Hebrew as you'd meet it in a book or on a sign, without niqqud. You recall what
it means.

![A Reading card. The front shows כלב alone. The back adds "dog", a photo of a dog, כֶּלֶב טוֹב
with niqqud in blue for masculine, its other forms, and a play button that reads it aloud.](../../assets/showcase/card-reading.png)

**Production**: the English, and you type the Hebrew. Anki marks what you typed against the
answer.

![A Production card for כלב. The front shows "dog", a photo and the prompt "type the noun + the
form of טוב that agrees with it" over a text box. The back shows כלב טוב typed correctly, then
כֶּלֶב טוֹב in blue, its other forms and a play button.](../../assets/showcase/card-production-noun.png)

**Listening**: only the word, read aloud. You recall what it means.

![A Listening card for גדול. The front is a play button alone. The back shows its two meanings,
the pointed גָּדוֹל, its forms, root and two example sentences.](../../assets/showcase/card-listening.png)

**Unusual variants**: your own cards for forms that don't follow the rules, such as an irregular plural.

![A variant card. The front says "female dog" over a photo of a puppy; the back answers
כַּלְבָּה.](../../assets/showcase/card-variant.png)

## The details

Each of these is optional reading.

### One spelling, many words

Everyday Hebrew is printed without niqqud, the vowel points, so the Reading card shows the word without niqqud.

However, without niqqud, one spelling can be many words. ספר is a book (סֵפֶר), a barber (סַפָּר),
"he counted" (סָפַר), a border (סְפָר) and more:

![The editor after typing ספר, asking "Which ספר do you mean? Pick one to start from
Wiktionary." with four choices: סֵפֶר, book; סַפָּר, barber; סָפַר, to count; and סְפָר,
border.](../../assets/showcase/editor-lookup.png)

So when the bare letters could be more than one word, the Reading card's front adds a short Hebrew
phrase that settles it, without translating: קראתי ספר, "I read a ___", can only be a book.

![A Reading card for ספר. The front shows ספר with "Context: קראתי ספר". The back adds "book",
סֵפֶר טוֹב in blue and its plural.](../../assets/showcase/card-reading-homograph.png)

### Gender, for nouns

A Hebrew noun's ending doesn't reliably say its gender. עִיר (city) is feminine with no feminine
ending, and its plural עָרִים even looks masculine. So a noun's Production card asks for the noun
with the form of טוב (good) that agrees with it: כלב טוב, but עיר טובה. You can't type the answer
without knowing the gender.

![A Production card for עיר. The front shows "city" and the prompt "type the noun + the form of טוב
that agrees with it". The back shows עיר טובה typed correctly, then עִיר טוֹבָה in pink and the
plural עָרִים.](../../assets/showcase/card-production-feminine.png)

The backs colour a noun by its gender, so it sticks visually too: blue for masculine, pink for
feminine, purple for a noun that takes either.

### Verbs, as an infinitive and a past

A verb is learned as its infinitive and its past for "he", as in ללכת הלך, because neither
predicts the other. The back also shows the binyan (the verb's pattern) and its root.

Each meaning carries the preposition that joins the verb to its object, shown as a pill: ללכת
takes לְ־ when it means to go somewhere, and מִ־ when it means to leave a place. The Production
front blanks the pills to "?", so you recall the preposition along with the verb.

![A Production card for ללכת. The front lists four meanings, two with a dashed "?" pill, a picture
of two people walking, the prompt "type the infinitive + its past for he" and a text box. The back
fills the pills with לְ־ and מִ־, shows ללכת הלך typed correctly, then לָלֶכֶת הָלַךְ with
niqqud, the present and future, pa'al and the root, and four example sentences.](../../assets/showcase/card-production-verb.png)

The editor fills a verb's forms, binyan and root from Wiktionary:

![The grammar section for חיכה, "to wait", filled in: the infinitive לְחַכּוֹת, its past חִכָּה
with and without niqqud, its present and future, the binyan pi'el and the root ח־כ־ה.](../../assets/showcase/editor-verb-grammar.png)

### Words with the same meaning

When two of your words share an English meaning, a Production card could take either answer. So
the card carries a hint that tells them apart, without giving the word away. The editor notices
the overlap for you and names the other word.

![The editor's hints section for רכב, a new word meaning "car". The recall hint reads "the
formal word", and below it: "Make sure your hint tells your word apart from:" מְכוֹנִית and אוֹטוֹ, which
also mean "car" and have no hint yet.](../../assets/showcase/editor-same-meaning-hint.png)

## The editor

The editor runs on your own computer, in your browser, and adds notes to Anki through the
[AnkiConnect](https://ankiweb.net/shared/info/2055492159) add-on. It writes a note only when you
click, and never deletes one.

**An offline Wiktionary lookup that fills only what it's sure of.** When a spelling could be more
than one word, it asks which, as with ספר above. Once you choose, it fills the forms, gender and
root, and leaves blank what Wiktionary doesn't give.

![The grammar section for חתול, filled in: Masculine, the pointed word, its masculine plural,
feminine singular and feminine plural, and the root ח־ת־ל.](../../assets/showcase/editor-noun-grammar.png)

**Links to Wiktionary, Pealim, Forvo and image search** for the word you typed, so checking a
form or finding a picture takes one click.

**A check for words already in your deck.**

![The editor after typing כלב: "Already in your deck: edit it instead?" with the existing note,
כֶּלֶב, noun, dog, and an Edit button.](../../assets/showcase/editor-duplicate.png)

**Images and recordings without the file juggling.** Paste an image straight from image search.
To use a person's voice instead of the computer's, download a recording from
[Forvo](https://forvo.com/) and come back to the tab, and the editor attaches it. Downloading from
Forvo needs a paid account; any MP3 works too.

![The media section: a picture of two people walking, and two recordings attached from
Downloads, pronunciation_he_ללכת.mp3 and, as the past, pronunciation_he_הלך.mp3.](../../assets/showcase/editor-media.png)

**Editing a note already in Anki**, with each change marked and a list of what will change
before you save.

![Editing גדול: the recall hint has been reworded, with the old text shown beneath it and a
Restore link, and the reading hint is marked Added. The save bar says "Will change: Hint for
remembering the Hebrew, Hint for reading the Hebrew".](../../assets/showcase/editor-edit-diff.png)

### Claude, if you want it

Claude is optional; everything above works without it. With an Anthropic API key, the editor also
offers the following, each for about a cent and only when you click:

- **A verb's meanings, each with its preposition**, short and ready for the card. You check the
  ones you want, just as you check Wiktionary's, and checking one fills in an English meaning.

  ![Claude's meanings for לשמור, both checked: "to keep, guard" with the preposition אֶת and a note
  that עַל is as common, and "to look after, protect" with עַל. Below, the English meanings hold
  both, each with its preposition chosen.](../../assets/showcase/editor-verb-meanings.png)

- **Hints and example sentences**, drafted where they're blank.
- **A check before each save**, which you can save past.

  ![The save bar after a check of כלב: "Claude found these. Fix what you agree with:" The recall
  hint gives away the answer, the example's adjectives are feminine though כלב is masculine, and
  the note calls כלב feminine. Each finding links to its field and has a fix to try.](../../assets/showcase/editor-claude-check.png)

## Try it

[`Hebrew.apkg`](https://github.com/Eric-Arellano/anki-hebrew-card-creation/raw/main/starter-deck/Hebrew.apkg) holds the note type, its decks and three
sample words with pictures, so you can see the cards in your own Anki. The [README](https://github.com/Eric-Arellano/anki-hebrew-card-creation#readme) covers running the
editor, which takes Node.js and a few minutes in a terminal.

The dictionary is [Wiktionary](https://en.wiktionary.org/)'s, by way of
[kaikki.org](https://kaikki.org/dictionary/Hebrew/), under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
