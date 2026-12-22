import { claudeAccess } from '#lib/server/claude.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ claude: claudeAccess() });
