import { claudeAccess } from '#lib/server/ai/client.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ claude: claudeAccess() });
