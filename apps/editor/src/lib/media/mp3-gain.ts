// Turns an MP3 up or down without decoding it. Each frame says how loud to play its samples, in
// steps of a quarter power of two, so changing that number loses no quality and needs no encoder.
// *Rejected: re-encoding, because no browser encodes MP3, so it would take a dependency.*

/** How much one step changes the volume. */
export const DECIBELS_PER_STEP = 20 * Math.log10(2 ** (1 / 4));

// By the header's index. 0 is a free-form rate, whose frames don't say their length.
const MPEG1_KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MPEG2_KBPS = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const MPEG1_HERTZ = [44100, 48000, 32000];
// By the header's version bits. MPEG 2.5, version 0, is an extension for low rates.
const HERTZ: Readonly<Record<number, readonly number[]>> = {
  3: MPEG1_HERTZ,
  2: MPEG1_HERTZ.map((hertz) => hertz / 2),
  0: MPEG1_HERTZ.map((hertz) => hertz / 4),
};

type Frame = { length: number; gainBits: number[] };

/**
 * `mp3` with every sample `steps` steps louder, or quieter when negative. `undefined` when any of
 * it isn't a plain MP3 frame, rather than change half a recording.
 */
export function withGain(
  mp3: Uint8Array<ArrayBuffer>,
  steps: number,
): Uint8Array<ArrayBuffer> | undefined {
  const gainBits = gainBitsOf(mp3);
  if (gainBits === undefined) return undefined;
  const changed = mp3.slice();
  for (const bit of gainBits) {
    const gain = byteAtBit(changed, bit);
    // Zero is a silent stretch, or the encoder's own first frame of notes.
    if (gain !== 0) setByteAtBit(changed, bit, Math.min(255, Math.max(1, gain + steps)));
  }
  return changed;
}

/** Where each gain in `mp3` starts, counted in bits, since none falls on a byte. */
function gainBitsOf(mp3: Uint8Array): number[] | undefined {
  const gainBits: number[] = [];
  let at = afterLeadingTags(mp3);
  while (at < mp3.length && !isTrailingTag(mp3, at)) {
    const frame = frameAt(mp3, at);
    if (frame === undefined) return undefined;
    // A download can end partway through its last frame, which no player plays.
    if (at + frame.length > mp3.length) break;
    gainBits.push(...frame.gainBits);
    at += frame.length;
  }
  return gainBits.length === 0 ? undefined : gainBits;
}

function hasTextAt(bytes: Uint8Array, at: number, text: string): boolean {
  return [...text].every((char, index) => bytes[at + index] === char.charCodeAt(0));
}

// Forvo's tag holds its logo, whose bytes could pass for a frame. A few files have two tags.
function afterLeadingTags(mp3: Uint8Array): number {
  let at = 0;
  while (hasTextAt(mp3, at, 'ID3')) {
    // The length has seven bits to a byte.
    const length = mp3.subarray(at + 6, at + 10).reduce((sum, byte) => sum * 128 + byte, 0);
    at += 10 + length;
  }
  return at;
}

function isTrailingTag(mp3: Uint8Array, at: number): boolean {
  return hasTextAt(mp3, at, 'TAG') || hasTextAt(mp3, at, 'APETAGEX');
}

function frameAt(mp3: Uint8Array, at: number): Frame | undefined {
  const [sync = 0, kind = 0, rates = 0, mode = 0] = mp3.subarray(at, at + 4);
  const version = (kind >> 3) & 0b11;
  const isLayer3 = ((kind >> 1) & 0b11) === 0b01;
  // A checksum covers the gains, so changing one would make a player drop the frame.
  const hasChecksum = (kind & 1) === 0;
  if (sync !== 0xff || kind >> 5 !== 0b111 || !isLayer3 || hasChecksum) return undefined;

  const isMpeg1 = version === 3;
  const kbps = (isMpeg1 ? MPEG1_KBPS : MPEG2_KBPS)[rates >> 4];
  const hertz = HERTZ[version]?.[(rates >> 2) & 0b11];
  if (!kbps || hertz === undefined) return undefined;

  const padding = (rates >> 1) & 1;
  const isMono = mode >> 6 === 0b11;
  const channels = isMono ? 1 : 2;
  // After the 32-bit header comes a preamble, then a block for each half-frame of each channel.
  // The gain follows two numbers in its block, of 12 and 9 bits.
  const preamble = isMpeg1 ? (isMono ? 18 : 20) : isMono ? 9 : 10;
  const blockLength = isMpeg1 ? 59 : 63;
  const blocks = isMpeg1 ? 2 * channels : channels;
  return {
    length: Math.floor(((isMpeg1 ? 144_000 : 72_000) * kbps) / hertz) + padding,
    gainBits: Array.from(
      { length: blocks },
      (_, block) => at * 8 + 32 + preamble + block * blockLength + 12 + 9,
    ),
  };
}

function byteAtBit(bytes: Uint8Array, bit: number): number {
  const [high = 0, low = 0] = bytes.subarray(bit >> 3, (bit >> 3) + 2);
  return (((high << 8) | low) >> (8 - (bit & 7))) & 0xff;
}

function setByteAtBit(bytes: Uint8Array, bit: number, value: number): void {
  const at = bit >> 3;
  const shift = 8 - (bit & 7);
  const [high = 0, low = 0] = bytes.subarray(at, at + 2);
  const pair = (((high << 8) | low) & ~(0xff << shift)) | (value << shift);
  bytes.set([pair >> 8, pair & 0xff], at);
}
