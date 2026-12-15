import type { AppSetup, SetupPart } from '@tvseri.es/schemas';

import { browserStorage } from '@/lib/browserStorage';
import { SETUP_HINT } from '@/lib/viewer/setupHintKey';

/** What the browser keeps of an open Finish setting up: what the menu draws */
export type SetupHint = Readonly<Pick<AppSetup, 'count' | 'next' | 'title'>>;

const PARTS: ReadonlySet<string> = new Set<SetupPart>([
  'services',
  'watching',
  'watched',
  'username',
  'history',
]);

const isSetupPart = (value: unknown): value is SetupPart =>
  typeof value === 'string' && PARTS.has(value);

/**
 * Keeps Finish setting up as the server last drew it, for one account: open
 * (its words and next part) or closed. The next first paint holds its row
 * on Home and the profile (`data-setup`, `htmlHints.ts`), and the account
 * menu draws its item from it with no request. Written where the server
 * draws the row (Home, the profile) and by the welcome when it closes, so a
 * member who skips to a deep link finds it in the menu. Stale at worst
 * until the next of those; wrong costs one shift. Without storage there is
 * no hint.
 *
 * Kept free of `valibot` and `@tvseri.es/schemas` at runtime: `MenuDialog`
 * reads this on every page, so pulling the schema barrel here would add it
 * to every route's first-load JS.
 */
const SETUP_HINT_CHANGE = 'tvseries:setup-hint';

/** Notifies header UI (e.g. cyan dot near username) when the setup hint changes */
export function subscribeToSetupHint(onChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SETUP_HINT[0]) {
      onChange();
    }
  };
  window.addEventListener(SETUP_HINT_CHANGE, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SETUP_HINT_CHANGE, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function persistSetupHint(
  username: string | null,
  setup: SetupHint | null,
): void {
  if (!username) {
    return;
  }
  const [key, version] = SETUP_HINT;
  const body = setup
    ? { c: setup.count, n: setup.next, t: setup.title, u: username, v: version }
    : { u: username, v: version };
  try {
    browserStorage()?.setItem(key, JSON.stringify(body));
  } catch {
    // full or blocked storage: no hint
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(SETUP_HINT_CHANGE));
  }
}

/** Only what the hint keeps crosses to the client (`SetupHint`), never the whole answer */
export const setupHintOf = (setup: AppSetup | null): SetupHint | null =>
  setup ? { count: setup.count, next: setup.next, title: setup.title } : null;

/** The open setup this browser knows for `username`; null when closed or unknown */
export function readSetupHint(
  storage: Pick<Storage, 'getItem'> | null,
  username: string,
): SetupHint | null {
  const [key, version] = SETUP_HINT;
  try {
    const raw = storage?.getItem(key);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('v' in parsed) ||
      !('u' in parsed) ||
      !('c' in parsed) ||
      !('t' in parsed) ||
      !('n' in parsed) ||
      parsed.v !== version ||
      parsed.u !== username ||
      typeof parsed.c !== 'string' ||
      typeof parsed.t !== 'string' ||
      !isSetupPart(parsed.n)
    ) {
      return null;
    }
    return { count: parsed.c, next: parsed.n, title: parsed.t };
  } catch {
    return null;
  }
}
