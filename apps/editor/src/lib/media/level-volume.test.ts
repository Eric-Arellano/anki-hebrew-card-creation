import { describe, expect, test } from 'vitest';
import { fixtureMedia } from '#tests/fixture-media.ts';
import { QUIET_TONE, QUIET_TONE_STEPS, stubAudioDecoding } from '#tests/stub-audio-decoding.ts';
import { levelVolume } from './level-volume.ts';
import { withGain } from './mp3-gain.ts';

const bytes = fixtureMedia('tone-forvo-mono.mp3');
const recording = new Blob([bytes], { type: 'audio/mpeg' });

describe('levelVolume', () => {
  test.each([
    ['one channel', [QUIET_TONE]],
    [
      'two channels, mixed',
      [QUIET_TONE.map((sample) => sample * 2), new Float32Array(QUIET_TONE.length)],
    ],
  ])('turns up a quiet recording of %s', async (_, channels) => {
    stubAudioDecoding(...channels);
    const leveled = await levelVolume(recording);
    expect(leveled.type).toBe('audio/mpeg');
    expect(new Uint8Array(await leveled.arrayBuffer())).toEqual(withGain(bytes, QUIET_TONE_STEPS));
  });

  test('keeps a recording the browser cannot decode', async () => {
    expect(await levelVolume(recording)).toBe(recording);
  });

  test('keeps a recording whose frames it cannot read', async () => {
    stubAudioDecoding(QUIET_TONE);
    const other = new Blob(['not an MP3']);
    expect(await levelVolume(other)).toBe(other);
  });
});
