// Apple's keyboards press a shortcut with ⌘, and every other keyboard with Ctrl, so the page names
// the one the learner has. The user agent says which, since `navigator.platform` is deprecated.
// The screenshots' browser runs on Linux and presents itself as a Mac (`e2e/lib/test.ts`).

export type ShortcutKey = 'Enter' | 'V';

const APPLE = /Macintosh|iPhone|iPad/;

/** How the page writes the shortcut that presses `key` on the keyboard `userAgent` names. */
export function shortcutKeys(key: ShortcutKey, userAgent: string): string {
  if (!APPLE.test(userAgent)) return `Ctrl+${key}`;
  return `⌘${key === 'Enter' ? '↵' : key}`;
}
