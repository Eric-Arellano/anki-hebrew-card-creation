// A new attachment carries the file's bytes as a `Blob`, which the standard library alone doesn't
// name. This names the type and nothing else, so `new Blob` still fails the pure check. The editor's
// DOM types merge their own `Blob` into this one.
interface Blob {
  readonly size: number;
  readonly type: string;
}
