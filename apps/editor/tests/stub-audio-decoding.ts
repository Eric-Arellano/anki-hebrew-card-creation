import { vi } from 'vitest';

/** Stands in for the browser's audio decoder, which jsdom lacks: every MP3 holds `channels`. */
export function stubAudioDecoding(...channels: Float32Array[]) {
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      async decodeAudioData() {
        return {
          numberOfChannels: channels.length,
          length: channels[0]?.length ?? 0,
          getChannelData: (channel: number) => channels[channel],
        };
      }
    },
  );
}

/** A fifth of a second of a 1 kHz tone, whose samples reach `peak`. */
export function toneSamples(peak: number, seconds = 0.2): Float32Array {
  return Float32Array.from(
    { length: 44_100 * seconds },
    (_, index) => peak * Math.sin((2 * Math.PI * 1000 * index) / 44_100),
  );
}

/** A tone 12 dB too quiet, which leveling turns up by `QUIET_TONE_STEPS`. */
export const QUIET_TONE = toneSamples(10 ** (-26.5 / 20));
export const QUIET_TONE_STEPS = 8;
