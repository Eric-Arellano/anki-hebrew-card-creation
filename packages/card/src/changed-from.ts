// How an input's value differs from what Anki holds, for the marker beside it while editing.

import { isSamePointedText } from '@anki-hebrew/hebrew/normalize.ts';
import type { Attachment } from './attachments.ts';

// What Anki holds while a note is being edited, which each change is marked against, and
// `undefined` for a new word, which has nothing to mark.
export type Held<T> = T | undefined;

export type Change =
  | { kind: 'added' }
  | { kind: 'changed'; was: string }
  | { kind: 'cleared'; was: string };

/** `undefined` while there is nothing held to compare with, or the value reads the same. */
export function textChange(held: string | undefined, now: string): Change | undefined {
  if (held === undefined) return undefined;
  const heldBlank = held.trim() === '';
  const nowBlank = now.trim() === '';
  if (heldBlank && nowBlank) return undefined;
  if (heldBlank) return { kind: 'added' };
  if (nowBlank) return { kind: 'cleared', was: held };
  return isSamePointedText(held, now) ? undefined : { kind: 'changed', was: held };
}

/** As `textChange`, for a list compared item by item, with `describe` writing what it was. */
export function listChange(
  held: readonly string[] | undefined,
  now: readonly string[],
  describe: (values: readonly string[]) => string,
): Change | undefined {
  if (held === undefined) return undefined;
  if (held.length === 0 && now.length === 0) return undefined;
  if (held.length === 0) return { kind: 'added' };
  if (now.length === 0) return { kind: 'cleared', was: describe(held) };
  const same =
    held.length === now.length &&
    held.every((value, index) => isSamePointedText(value, now[index] ?? ''));
  return same ? undefined : { kind: 'changed', was: describe(held) };
}

export type RowPairing<T> = {
  // For each row of `now`, the held row it is marked against, or `undefined` for a row Anki lacks.
  was: readonly (T | undefined)[];
  // Each held row no row of `now` pairs with, leaving out blank ones. `at` is where in `now` Restore
  // puts it back: after the rows paired with the held rows before it.
  removed: readonly { index: number; row: T; at: number }[];
};

/**
 * Pairs each row of `now` with a held row that holds the same `fields`, so removing or moving one
 * row leaves the others unmarked. The rows left over pair in order, as a row edited in place.
 */
export function pairRows<T>(
  held: readonly T[],
  now: readonly T[],
  fields: (row: T) => readonly string[],
  isBlank: (row: T) => boolean,
): RowPairing<T> {
  const matched = sameRows(held, now, fields);
  const unmatchedHeld = held.map((_, index) => index).filter((index) => !matched.includes(index));
  const unmatchedNow = matched.flatMap((index, i) => (index === undefined ? [i] : []));
  const paired = matched.map((index, i) => index ?? unmatchedHeld[unmatchedNow.indexOf(i)]);
  return {
    was: paired.map((index) => (index === undefined ? undefined : held[index])),
    removed: held
      .map((row, index) => ({
        index,
        row,
        at: paired.findLastIndex((other) => other !== undefined && other < index) + 1,
      }))
      .filter(({ index, row }) => !paired.includes(index) && !isBlank(row)),
  };
}

/** For each row of `now`, the first held row not yet taken that holds the same `fields`. */
function sameRows<T>(
  held: readonly T[],
  now: readonly T[],
  fields: (row: T) => readonly string[],
): (number | undefined)[] {
  function isSame(a: T, b: T) {
    const other = fields(b);
    return fields(a).every((field, index) => isSamePointedText(field, other[index] ?? ''));
  }
  const taken = new Set<number>();
  return now.map((row) => {
    const index = held.findIndex((heldRow, i) => !taken.has(i) && isSame(heldRow, row));
    if (index === -1) return undefined;
    taken.add(index);
    return index;
  });
}

// The last row is cleared rather than removed, so there is always one to type in.
export function withoutRow<T>(now: readonly T[], index: number, blank: () => T): T[] {
  return now.length === 1 ? [blank()] : now.toSpliced(index, 1);
}

/** `now` with the row at `index` swapped with its neighbour `by` rows away, if there is one. */
export function withRowMoved<T>(now: readonly T[], index: number, by: -1 | 1): T[] {
  const other = index + by;
  const [row, neighbour] = [now[index], now[other]];
  if (row === undefined || neighbour === undefined) return [...now];
  return now.with(index, neighbour).with(other, row);
}

/** As `listChange`, for attachments, which are the same when their filenames are. */
export function attachmentsChange(
  held: readonly Attachment[] | undefined,
  now: readonly Attachment[],
  noun: 'image' | 'recording',
): Change | undefined {
  return listChange(
    held?.map(({ filename }) => filename),
    now.map(({ filename }) => filename),
    ({ length }) => `${length} ${noun}${length === 1 ? '' : 's'}`,
  );
}
