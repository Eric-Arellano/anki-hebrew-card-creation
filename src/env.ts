import { homedir } from 'node:os';
import { join } from 'node:path';
import { defineEnvVars } from '@sveltejs/kit/env';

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
});
