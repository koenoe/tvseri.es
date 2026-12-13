import { type AppSetup, SetupPartSchema } from '@tvseri.es/schemas';
import * as v from 'valibot';

import { browserStorage } from '@/lib/browserStorage';
import { readHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

/** What the browser keeps of an open Finish setting up: what the menu draws */
export type SetupHint = Readonly<Pick<AppSetup, 'count' | 'next' | 'title'>>;

const OpenSchema = v.object({
  c: v.string(),
  n: SetupPartSchema,
  t: v.string(),
});

/**
 * Keeps Finish setting up as the server last drew it, for one account: open
 * (its words and next part) or closed. The next first paint holds its row
 * on Home and the profile (`data-setup`, `htmlHints.ts`), and the account
 * menu draws its item from it with no request. Written where the server
 * draws the row (Home, the profile) and by the welcome when it closes, so a
 * member who skips to a deep link finds it in the menu. Stale at worst
 * until the next of those; wrong costs one shift. Without storage there is
 * no hint.
 */
export function persistSetupHint(
  username: string | null,
  setup: SetupHint | null,
): void {
  if (!username) {
    return;
  }
  const body = setup ? { c: setup.count, n: setup.next, t: setup.title } : {};
  writeHint(browserStorage(), HINT_KEYS.setup, body, username);
}

/** Only what the hint keeps crosses to the client (`SetupHint`), never the whole answer */
export const setupHintOf = (setup: AppSetup | null): SetupHint | null =>
  setup ? { count: setup.count, next: setup.next, title: setup.title } : null;

/** The open setup this browser knows for `username`; null when closed or unknown */
export function readSetupHint(
  storage: Pick<Storage, 'getItem'> | null,
  username: string,
): SetupHint | null {
  const hint = readHint(storage, HINT_KEYS.setup, OpenSchema, username);
  return hint ? { count: hint.c, next: hint.n, title: hint.t } : null;
}
