import type { Homograph } from '#lib/ai/homographs.ts';

/** What the dictionary lists as the other readings of ספר. */
export const SEFER_HOMOGRAPHS: Homograph[] = [
  { pointed: 'סַפָּר', partOfSpeech: 'noun', definitions: ['barber'] },
  { pointed: 'סָפַר', partOfSpeech: 'verb', definitions: ['to count'] },
  { pointed: 'סְפָר', partOfSpeech: 'noun', definitions: ['border, frontier'] },
];
