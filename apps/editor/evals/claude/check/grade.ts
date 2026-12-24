import type { FieldKey } from '@anki-hebrew/anki/note-type.ts';
import type { NoteCheck } from '#lib/ai/check.ts';
import type { Graded } from '../graded.ts';
import type { CheckCase } from './cases.ts';

export function gradeCheck({ name, faults }: CheckCase, { findings }: NoteCheck): Graded {
  const flagged = new Set<FieldKey>(findings.map(({ field }) => field));
  const missed = faults.filter((field) => !flagged.has(field));
  const unexpected = findings.filter(({ field }) => !faults.includes(field));
  return {
    problems: [
      ...(missed.length === 0 ? [] : [`MISSED ${name}: ${missed.join(', ')}`]),
      ...unexpected.map(
        ({ field, problem }) =>
          `${faults.length === 0 ? 'FALSE ALARM' : 'ALSO'} ${name}: ${field}: ${problem}`,
      ),
    ],
    lines: [
      `${name}:`,
      ...findings.map(({ field, problem, rewrite }) => `  ${field}: ${problem} → ${rewrite ?? ''}`),
    ],
  };
}
