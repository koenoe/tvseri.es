import 'server-only';

import type { AppLandingIndex } from '@tvseri.es/schemas';

import { isUnavailable } from '@/lib/cache/unavailable';
import { INDEX_END_LINE } from '@/lib/discover/endLines';
import {
  INDEX_COPY,
  INDEX_GROUND,
  type IndexKind,
  indexMeta,
} from '@/lib/discover/indexCopy';
import { decadeChips, networkChips } from '@/lib/discover/lists/indexChips';
import { getIndexChips } from '@/lib/discover/lists/lists';

import { AppNotFound, degradedIf } from '../appRoute';
import { settled } from './parts';
import { landingTarget } from './targets';

const isIndexKind = (kind: string): kind is IndexKind =>
  Object.hasOwn(INDEX_COPY, kind);

/** Networks and decades are static; countries and languages are read (`IndexPage`) */
const chipsOf = (kind: IndexKind) =>
  kind === 'decade'
    ? decadeChips()
    : kind === 'network'
      ? networkChips()
      : settled(getIndexChips(kind));

/**
 * A kind's index (`IndexPage`): its title, count, a chip per landing and
 * its end card. Failed, without a count or chips, while the list can't be
 * read. 404 for a kind without one.
 */
export async function indexAnswer(kind: string): Promise<AppLandingIndex> {
  if (!isIndexKind(kind)) {
    throw new AppNotFound();
  }
  const copy = INDEX_COPY[kind];
  const chips = await chipsOf(kind);
  const failed = isUnavailable(chips);
  return degradedIf(
    {
      chips: failed
        ? []
        : chips.map(({ href, label }) => ({
            label,
            target: landingTarget(href),
          })),
      end: { line: INDEX_END_LINE, title: copy.end },
      failed,
      ground: INDEX_GROUND,
      kind,
      meta: failed
        ? null
        : { icon: copy.icon, text: indexMeta(kind, chips.length) },
      title: copy.title,
    },
    failed,
  );
}
