// Forvo's volunteers record at any volume, so every recording is turned up or down to match the
// others before it reaches the media folder, and wherever the learner hears it before that.

import { SAMPLE_RATE, stepsToLevel } from '#lib/media/loudness.ts';
import { withGain } from '#lib/media/mp3-gain.ts';

/** `recording` at the volume of the others, or as it came when it isn't an MP3 we can read. */
export async function leveledRecording(recording: Blob): Promise<Blob> {
  const bytes = new Uint8Array(await recording.arrayBuffer());
  const samples = await decodeToMono(bytes);
  if (samples === undefined) return recording;
  const leveled = withGain(bytes, stepsToLevel(samples));
  return leveled === undefined ? recording : new Blob([leveled], { type: recording.type });
}

/** The samples of `mp3`, its channels mixed into one, or `undefined` when the browser can't decode it. */
async function decodeToMono(mp3: Uint8Array<ArrayBuffer>): Promise<Float32Array | undefined> {
  // Decodes to the rate and, unlike an `AudioContext`, needs no click first.
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  try {
    // A copy, because decoding takes the buffer away.
    const decoded = await context.decodeAudioData(mp3.slice().buffer);
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, channel) =>
      decoded.getChannelData(channel),
    );
    return new Float32Array(decoded.length).map(
      (_, index) =>
        channels.reduce((sum, channel) => sum + (channel[index] ?? 0), 0) / channels.length,
    );
  } catch {
    return undefined;
  }
}
