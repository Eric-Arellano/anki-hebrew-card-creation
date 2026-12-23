import candidates from '@anki-hebrew/tests/fixtures/dictionary/candidates.json' with {
  type: 'json',
};
import { expect, test } from 'vitest';
import { lookUpFixtureCandidates } from './fixture-candidates.ts';

test('candidates.json holds what the lookup answers', async () => {
  expect(await lookUpFixtureCandidates(), 'Run `pnpm candidates:update`.').toEqual(candidates);
});
