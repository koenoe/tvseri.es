import * as v from 'valibot';

import { browserStorage } from '@/lib/browserStorage';
import { readHint, writeHint } from '@/lib/viewer/hintStorage';
import { HINT_KEYS } from '@/lib/viewer/htmlHints';
import { keepLatest } from '@/lib/viewer/latestProfiles';

const LanesHintSchema = v.object({ p: v.record(v.string(), v.string()) });

/**
 * Keeps the lanes hint current for the next first paint
 * (`lib/viewer/htmlHints.ts`): per profile, the rules that fit the lanes'
 * placeholders to what it had when it loaded here. Something changed since:
 * one shift, as without a hint. Written only when it changes; without storage
 * there is no hint.
 */
export function persistLanesHint(
  viewer: string | null,
  profile: string,
  rules: string,
): void {
  if (!viewer) {
    return;
  }
  const storage = browserStorage();
  const name = profile.toLowerCase();
  const kept =
    readHint(storage, HINT_KEYS.lanes, LanesHintSchema, viewer)?.p ?? {};
  if (kept[name] === rules) {
    return;
  }
  const others = Object.entries(kept).filter(([one]) => one !== name);
  const p = Object.fromEntries(keepLatest(others, [name, rules]));
  writeHint(storage, HINT_KEYS.lanes, { p }, viewer);
}
