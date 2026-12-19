# The `Hebrew` note type's templates

The other files here are byte-exact copies of the card templates and Styling in my Anki, written
by `pnpm snapshot-note-type` (`../note-type-snapshot.ts`). Edit them in Anki, then snapshot. This
README is the one file the snapshot leaves alone, so it holds the decisions the templates can't
carry as comments.

- **A card speaks `Word pointed` when `Audio` is empty**: the Reading and Production backs and the
  Listening front. A recording, when there is one, always wins. The niqqud tells the voice how to
  say the word. *Rejected: speaking `Answer pointed`, because a noun's also holds the agreeing
  טוב.*
- **The variant backs always speak their answer**, since a variant never has a recording.
- **The play button sits inside the pointed answer's line** on every back, so it reads as that
  word's sound, and the Styling sizes it there. The Listening front wraps its button in
  `.listen`, which makes it large, since it is that card's one control.
- **Every `tts` tag names `voices=Apple_Carmit_(Enhanced)`.** Anki takes the first voice listed
  that the device has, and otherwise its first Hebrew voice, so naming a voice another learner
  lacks costs them nothing. Without the name, my Mac picks the plain Carmit.
