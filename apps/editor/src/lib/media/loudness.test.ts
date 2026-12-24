import { describe, expect, test } from 'vitest';
import { QUIET_TONE, QUIET_TONE_STEPS, toneSamples } from '#tests/stub-audio-decoding.ts';
import { loudnessOf, stepsToLevel } from './loudness.ts';

function withPauses(samples: Float32Array) {
  const pause = new Float32Array(44_100);
  return new Float32Array([...pause, ...samples, ...pause]);
}

describe('loudnessOf', () => {
  // The standard defines a full-scale 1 kHz tone in one channel as -3.01.
  test('matches the standard on its reference tone', () => {
    expect(loudnessOf(toneSamples(1, 1))).toBeCloseTo(-3.01, 1);
  });

  test('leaves out the pauses around a word', () => {
    const word = toneSamples(0.1);
    expect(loudnessOf(withPauses(word))).toBeCloseTo(loudnessOf(word), 0);
  });
});

describe('stepsToLevel', () => {
  // A 1 kHz tone is as loud as its peak, less 3 dB.
  test.each([
    ['turns a quiet recording up', QUIET_TONE, QUIET_TONE_STEPS],
    ['turns a loud one down', toneSamples(10 ** (-8.5 / 20)), -4],
    ['leaves one already level', toneSamples(10 ** (-14.5 / 20)), 0],
    ['leaves silence', new Float32Array(44_100), 0],
    ['leaves a recording with no samples', new Float32Array(), 0],
  ])('%s', (_, samples, steps) => {
    expect(stepsToLevel([samples])).toBe(steps);
  });

  describe('when a click peaks far above the word', () => {
    function clicking(peak: number) {
      const samples = QUIET_TONE.slice();
      samples[100] = peak;
      return samples;
    }

    test('turns it up only until the click would distort', () => {
      expect(stepsToLevel([clicking(0.5)])).toBe(3);
    });

    test('goes by the click even when only one channel has it', () => {
      expect(stepsToLevel([clicking(0.5), QUIET_TONE])).toBe(3);
    });

    test('never turns it down for a click already too loud', () => {
      expect(stepsToLevel([clicking(1)])).toBe(0);
    });
  });
});
