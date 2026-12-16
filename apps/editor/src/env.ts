import { homedir } from 'node:os';
import { join } from 'node:path';
import { DICTIONARY_DIRECTORY } from '@anki-hebrew/dictionary/paths.ts';
import { defineEnvVars } from '@sveltejs/kit/env';
import { parseSandboxUrl } from '#lib/server/sandbox-url.ts';

export const variables = defineEnvVars({
  ANTHROPIC_API_KEY: {
    description: 'Lets the editor ask Claude, which suggests examples and checks each note.',
    // Optional, since a learner may have no Console account: without it the editor hides Claude.
    // Blank counts as unset, so a `.env` line left empty turns Claude off too.
    schema: (value) => value || undefined,
  },
  FORVO_DOWNLOADS: {
    description: 'The folder the browser saves downloads to, where Forvo pronunciations land.',
    // Blank counts as unset, like the API key.
    schema: (value) => value || join(homedir(), 'Downloads'),
  },
  DICTIONARY_DIR: {
    description: 'The folder holding the dictionary and its index.',
    // `pnpm sandbox` points it at an index of the fixture dictionary. Blank counts as unset.
    schema: (value) => value || DICTIONARY_DIRECTORY,
  },
  SANDBOX_URL: {
    description: 'The sandbox Anki to use in place of the real one. `pnpm sandbox` sets it.',
    schema: parseSandboxUrl,
  },
  SANDBOX_CLAUDE: {
    description: 'Under the sandbox, `off` shows the editor as it is without a Claude key.',
    schema: (value): 'on' | 'off' => {
      if (!value || value === 'on') return 'on';
      if (value === 'off') return 'off';
      throw new Error(`SANDBOX_CLAUDE must be on or off, not ${value}`);
    },
  },
});
