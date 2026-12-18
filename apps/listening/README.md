# Listening practice

A second tool beside the editor, growing toward a podcast of short dialogues written from the words
in your deck. For now it scores any Hebrew text against your deck, such as song lyrics or a
podcast's transcript:

```sh
pnpm listening coverage lyrics.txt
```

It prints the share of the text's words you know, then the words you don't. A word counts as known
when the dictionary finds it to be a form of a word in your deck that you've studied, with
prefixes like ו, ה and ב stripped. So it needs Anki open and the dictionary indexed, as for the
editor. While Anki is closed it uses your deck as it last read it, from `data/listening/`.

It only reads your deck. A word Wiktionary doesn't have is listed apart, and never counted as
known.
