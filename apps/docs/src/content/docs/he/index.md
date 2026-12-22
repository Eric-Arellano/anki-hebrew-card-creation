---
title: Hebrew Card Helper
description: A Hebrew flashcard deck, and a card helper that fills in its cards for you.
---

A Hebrew flashcard deck, and a card helper that fills in its cards for you.

[Anki](https://apps.ankiweb.net/) is a flashcard app. It shows you each card just before you
would forget it, so a few minutes a day keeps thousands of words fresh. Making good Hebrew cards
by hand is slow, and this project does most of the work:

- **The deck** drills what Hebrew learners forget: reading without niqqud, a noun's gender, and
  which past goes with which infinitive.
- **The card helper** makes the deck's cards. You type a Hebrew word, and it looks the word up in
  Wiktionary and fills in what Wiktionary is sure of. You check its work, and it adds the word to
  Anki when you click.

![The card helper with the noun חתול typed in. The headline shows the pointed חָתוּל and "cat". A box
says it was filled in from Wiktionary, with its pointed spelling, root and meaning; Noun is
selected. Under Meanings, Wiktionary's meaning "cat" is checked, in a row to edit.](../../../assets/showcase/hero.png)

## The cards

Each word you add becomes up to five cards, and each card asks something different. Every card
can read the word aloud in your computer's or phone's Hebrew voice. If it sounds robotic, you may be
able to [get a better one](voice/).

**Reading** shows the Hebrew without niqqud, as you'd see it in a book or on a sign. You recall
what it means.

![A Reading card. The front shows כלב alone. The back adds "dog", a photo of a dog, כֶּלֶב טוֹב
with niqqud in blue for masculine beside a play button that reads it aloud, and its other forms.](../../../assets/showcase/card-reading.png)

**Production** shows the English, and you type the Hebrew. Anki marks what you typed against the
answer.

![A Production card for כלב. The front shows "dog", a photo and the prompt "type the noun + the
form of טוב that agrees with it" over a text box. The back shows כלב טוב typed correctly, then
כֶּלֶב טוֹב in blue beside a play button, and its other forms.](../../../assets/showcase/card-production-noun.png)

**Listening** plays the word aloud and shows nothing else. You recall what it means.

![A Listening card for גדול. The front is a play button alone. The back shows its two meanings,
the pointed גָּדוֹל, its forms, root and two example sentences.](../../../assets/showcase/card-listening.png)

**Variants** are up to two cards of your own, for forms of the word that are hard to remember,
like כַּלְבָּה, a female dog.

![A variant card. The front says "female dog" over a photo of a puppy; the back answers
כַּלְבָּה, "a form of כֶּלֶב".](../../../assets/showcase/card-variant.png)

[Study your deck](studying/) shows what to do each day, and how to study on your phone.

## Made for Hebrew

### One spelling, many words

Books and signs leave out niqqud, so the Reading card does too. Without niqqud, one spelling can
be several words. ספר can be a book, a barber, "he counted" or a border, and the card helper asks
which one you mean:

![The card helper after typing ספר, asking "Which ספר do you mean? Pick one to start from
Wiktionary." with four choices: סֵפֶר, book; סַפָּר, barber; סָפַר, to count; and סְפָר,
border.](../../../assets/showcase/editor-lookup.png)

For a word like ספר, you give the Reading card a short Hebrew phrase that fits only one meaning.
The phrase doesn't translate the word: only a book fits קראתי ספר, "I read a \_\_\_".

![A Reading card for ספר. The front shows ספר with "Context: קראתי ספר". The back adds "book",
סֵפֶר טוֹב in blue and its plural.](../../../assets/showcase/card-reading-homograph.png)

### A noun's gender

A noun's ending doesn't always tell you its gender. עִיר (city) is feminine without a feminine
ending, and its plural עָרִים looks masculine. So a noun's Production card asks you to type the
noun with the form of טוב (good) that agrees with it: כלב טוב, but עיר טובה. You can't get it
right without knowing the gender.

![A Production card for עיר. The front shows "city" and the prompt "type the noun + the form of טוב
that agrees with it". The back shows עיר טובה typed correctly, then עִיר טוֹבָה in pink and the
plural עָרִים.](../../../assets/showcase/card-production-feminine.png)

The back of every card colours a noun by its gender: blue for masculine, pink for feminine, and
purple for a noun that can be either.

### A verb's past and its prepositions

You learn a verb as its infinitive and its past for "he", as in ללכת הלך, since you can't work out
one from the other.

Each meaning also has the preposition that joins the verb to its object. ללכת takes לְ־ when it
means to go somewhere, and מִ־ when it means to leave a place. The Production card hides each
preposition behind a "?", so you recall it along with the verb.

![A Production card for ללכת. The front lists four meanings, two with a dashed "?" pill, a picture
of two people walking, the prompt "type the infinitive + its past for he" and a text box. The back
fills the pills with לְ־ and מִ־, shows ללכת הלך typed correctly, then לָלֶכֶת הָלַךְ with
niqqud, the present and future, pa'al and the root, and four example sentences.](../../../assets/showcase/card-production-verb.png)

### Words with the same meaning

מכונית and אוטו both mean "car", so a Production card that asks for "car" could take either. You
give each card a hint that tells the words apart without giving the answer away. The card
helper notices when two of your words share a meaning and names the other word.

![The card helper's hints section for רכב, a new word meaning "car". The recall hint reads "the
formal word", and below it: "Make sure your hint tells your word apart from:" מְכוֹנִית and אוֹטוֹ, which
also mean "car" and have no hint yet.](../../../assets/showcase/editor-same-meaning-hint.png)

## The card helper

The card helper runs on your computer. It changes your deck only when you click “Add to deck” or
“Save changes”, and it never deletes anything. Nothing leaves your computer unless you set up
Claude, as [Your privacy](privacy/) explains.

- **It fills in what Wiktionary is sure of**: a word's forms, gender, binyan and root. It leaves a
  field blank when Wiktionary doesn't say.

  ![The grammar section for חיכה, "to wait", filled in: the infinitive לְחַכּוֹת, its past חִכָּה
  with and without niqqud, its present and future, the binyan pi'el and the root
  ח־כ־ה.](../../../assets/showcase/editor-verb-grammar.png)

- **It links to Wiktionary, Pealim, Forvo and image search** for your word, so checking a form or
  finding a picture takes one click.
- **It tells you when a word is already in your deck**, and offers to edit that one instead.
- **It takes a picture you paste**, and a recording of a person if you want one, such as from
  [Forvo](https://forvo.com/).
- **It edits words already in your deck**, and shows what will change before you save.

### Claude, if you want it

Everything above works without Claude. If you set up Claude with Anthropic, the company that
makes it, the card helper can also do these, each for about two cents when you click. Claude sees
only the text of the word you're working on.

- **Improve a verb's meanings**: shorten the wording, fill in each preposition and add meanings that
  Wiktionary lacks. You uncheck any you don't want.

  ![The meanings of לשמור after Claude improves them: "to keep, guard" with the preposition אֶת and
  a note that עַל is at least as common for "guard". Below, checked and tagged, are two Claude added:
  "to look after, protect, guard" with עַל, and "to save, keep (for someone)" with לְ־.](../../../assets/showcase/editor-verb-meanings.png)

- **Draft hints and example sentences** where you left them blank.
- **Check your card before you save it.** You fix what you agree with, and can save anyway.

  ![The save bar after a check of כלב: "Claude found these. Fix what you agree with:" The recall
  hint gives away the answer, the example's adjectives are feminine though כלב is masculine, and
  the notes field calls כלב feminine. Each finding links to its field and has a fix to try.](../../../assets/showcase/editor-claude-check.png)

## Try it

To see the cards in your own Anki, import the starter deck,
[`Hebrew.apkg`](https://github.com/Eric-Arellano/anki-language-card-helper/raw/main/starter-deck/Hebrew.apkg).
It has three sample words with pictures.

Setting up the card helper takes a terminal for now. The
[README](https://github.com/Eric-Arellano/anki-language-card-helper#readme) has the steps.

The dictionary is [Wiktionary](https://en.wiktionary.org/)'s, by way of
[kaikki.org](https://kaikki.org/dictionary/Hebrew/), under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
