import * as v from 'valibot';

import { browserStorage } from '@/lib/browserStorage';
import { readHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';

/** The profiles kept: the latest ones looked at */
const KEPT = 20;

const UpNextHintSchema = v.object({ n: v.array(v.string()) });

/**
 * Keeps the up-next hint current for the next first paint
 * (`lib/viewer/htmlHints.ts`): the profiles whose Watching now (or your own
 * Up next) was the empty line when it loaded, so their placeholder is that
 * line and not the card. Wrong either way costs one shift, as without a
 * hint. Written only when it changes; without storage there is no hint.
 */
export function persistUpNextHint(
  viewer: string | null,
  profile: string,
  empty: boolean,
): void {
  if (!viewer) {
    return;
  }
  const storage = browserStorage();
  const name = profile.toLowerCase();
  const kept =
    readHint(storage, HINT_KEYS.upNext, UpNextHintSchema, viewer)?.n ?? [];
  if (kept.includes(name) === empty) {
    return;
  }
  const others = kept.filter((one) => one !== name);
  const n = empty ? [...others, name].slice(-KEPT) : others;
  writeHint(storage, HINT_KEYS.upNext, { n }, viewer);
}
