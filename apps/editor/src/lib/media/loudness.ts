// How loud a recording sounds, and how far to turn it to match the others. Forvo already evens out
// its files' peaks, so one click can leave a word quiet: this goes by the word's own loudness.

import { DECIBELS_PER_STEP } from '#lib/media/mp3-gain.ts';

/** The rate `loudnessOf` takes samples at, which its filters are worked out for. */
export const SAMPLE_RATE = 44_100;

// What Apple's Carmit (Enhanced) measures, so a recording and the computer voice sound alike.
const TARGET_DECIBELS = -17.5;
// Decoders differ slightly, so a peak at 0 could distort in one of them.
const HIGHEST_PEAK_DECIBELS = -1;

const WINDOW_SAMPLES = Math.round(SAMPLE_RATE * 0.02);
// How far under the loudest moment still counts as the word rather than a pause.
const WORD_RANGE_DECIBELS = 20;

type Biquad = { b: readonly [number, number, number]; a: readonly [number, number] };

// The two filters of ITU-R BS.1770, the broadcast loudness standard, which weigh sound as an ear
// does: more for the high pitches, and nothing for rumble.
const EAR_FILTERS: readonly Biquad[] = [
  {
    b: [1.5308412300503478, -2.6509799951547297, 1.169079079921587],
    a: [-1.6636551132560202, 0.7125954280732254],
  },
  { b: [1, -2, 1], a: [-1.9891696736297957, 0.9891990357870394] },
];

function filtered(samples: Float32Array, { b, a }: Biquad): Float32Array {
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return samples.map((x) => {
    const y = b[0] * x + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  });
}

// Not `Math.max(...values)`, which throws when a long recording gives it too many arguments.
function peakOf(values: readonly number[] | Float32Array): number {
  let peak = 0;
  for (const value of values) peak = Math.max(peak, Math.abs(value));
  return peak;
}

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function mixed(channels: readonly Float32Array[]): Float32Array {
  return new Float32Array(channels[0]?.length ?? 0).map((_, index) =>
    mean(channels.map((channel) => channel[index] ?? 0)),
  );
}

/** The loudness of the word in `samples`, in decibels, leaving out the pauses around it. */
export function loudnessOf(samples: Float32Array): number {
  const heard = EAR_FILTERS.reduce(filtered, samples);
  const powers = Array.from({ length: Math.ceil(heard.length / WINDOW_SAMPLES) }, (_, index) => {
    const window = heard.subarray(index * WINDOW_SAMPLES, (index + 1) * WINDOW_SAMPLES);
    return window.reduce((sum, sample) => sum + sample ** 2, 0) / window.length;
  });
  const quietest = peakOf(powers) * 10 ** (-WORD_RANGE_DECIBELS / 10);
  return -0.691 + 10 * Math.log10(mean(powers.filter((power) => power >= quietest)));
}

/** How many steps `withGain` should turn a recording of `channels`, without distorting its peak. */
export function stepsToLevel(channels: readonly Float32Array[]): number {
  const loudness = loudnessOf(mixed(channels));
  // Silence, or no samples at all.
  if (!Number.isFinite(loudness)) return 0;
  // Of each channel, because mixing them halves a peak that only one has.
  const peak = peakOf(channels.map(peakOf));
  const wanted = Math.round((TARGET_DECIBELS - loudness) / DECIBELS_PER_STEP);
  const room = Math.floor((HIGHEST_PEAK_DECIBELS - 20 * Math.log10(peak)) / DECIBELS_PER_STEP);
  // A peak already over the limit is no reason to turn a quiet recording down.
  return Math.min(wanted, Math.max(0, room));
}
