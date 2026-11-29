# Claude without an API key, by copy and paste

## Context

Claude makes better cards, but an API key needs a Console account with billing, which the
learner in `learner-onboarding.md` may never set up. Many people already use a chatbot. With this
mode, the editor copies a prompt, the learner pastes it into their chat and pastes the reply back.

Saved for later. Build it only if a learner who wants Claude stops at the Console.

## Decisions

- **The same prompts and parsing as the API path.** A reply that doesn't parse is refused with a
  message, never guessed at.
- **Nothing leaves the machine except what the learner pastes**, so the network rule holds.
- It changes the decision in `anki-addon.md` that hides Claude's buttons when no key is set.
- **Open:** whether chat replies parse reliably enough, and which actions (the check, a verb's
  meanings, suggestions) are worth two pastes each.

## PR 1: Copy the prompt, paste the reply

- With no key set, each Claude action offers "Copy prompt" and a box for the reply.

## Verification

- With no key, each action works through a free chatbot plan, and a mangled reply is refused.
