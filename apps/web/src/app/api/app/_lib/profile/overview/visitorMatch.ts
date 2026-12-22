import 'server-only';

import type {
  LibraryIds,
  TasteMatchResponse,
  TasteSplitGenre,
} from '@tvseri.es/schemas';
import { LEVELS } from '@/lib/circle/levels';
import {
  factsLine as bothFactsLine,
  nextLabel as bothNextLabel,
  relationLine as bothRelationLine,
} from '@/lib/profile/bothCopy';
import {
  compatibilityLead,
  NO_SHARED_LINE,
  PROOF_SHOWS,
  proofParts,
  separatorBefore,
} from '@/lib/profile/matchCopy';
import { type SplitRow, theirRow, yourRow } from '@/lib/profile/splitCopy';
import type { VisitorOverview } from './lane';

/** How alike the two tastes are, and the series that prove it */
export function matchBlock(
  raw: TasteMatchResponse,
  ownerUsername: string,
  viewerLibrary: LibraryIds | null,
): NonNullable<VisitorOverview['match']> {
  const m = raw.match;
  const hasLevel = m.level !== null && !m.notEnough;
  const named = m.sharedShows.slice(0, PROOF_SHOWS);
  const proofPartsArr: Array<{
    kind: 'series' | 'text';
    seriesId: number | null;
    text: string;
  }> = [];
  if (named.length === 0) {
    proofPartsArr.push({
      kind: 'text',
      seriesId: null,
      text: NO_SHARED_LINE,
    });
  } else {
    const { before, after } = proofParts(m);
    proofPartsArr.push({ kind: 'text', seriesId: null, text: before });
    named.forEach((show, idx) => {
      const sep = separatorBefore(idx, named.length);
      if (sep) {
        proofPartsArr.push({ kind: 'text', seriesId: null, text: sep });
      }
      proofPartsArr.push({
        kind: 'series',
        seriesId: show.id,
        text: show.title,
      });
    });
    proofPartsArr.push({ kind: 'text', seriesId: null, text: after });
  }

  return {
    lead: compatibilityLead(ownerUsername, hasLevel),
    level: m.level,
    levelWord: m.level ? `${LEVELS[m.level].word}.` : null,
    newToYou: raw.newToYou.slice(0, 6).map((show) => ({
      backdropColor: '',
      onWatchlist: viewerLibrary?.watchlist.includes(show.id) ?? false,
      poster: show.posterImage,
      seriesId: show.id,
      slug: show.slug,
      title: show.title,
    })),
    notEnough: m.notEnough,
    proofParts: proofPartsArr,
    sharedCount: m.sharedCount,
  };
}

/** The series both watch */
export function bothWatchBlock(
  raw: TasteMatchResponse | null,
): VisitorOverview['bothWatch'] {
  const sharedShows = raw?.match.sharedShows ?? [];
  return {
    items: sharedShows.slice(0, 4).map((show) => {
      const nl = bothNextLabel(show.next);
      const fl = bothFactsLine(show);
      return {
        backdropColor: '',
        factsLine: [fl.year, fl.seasons, fl.genre].filter(Boolean).join(' · '),
        nextLabel: nl?.text ?? null,
        nextTone:
          nl?.tone === 'pink'
            ? ('pink' as const)
            : nl?.tone === 'cyan'
              ? ('cyan' as const)
              : ('default' as const),
        poster: show.posterImage,
        relationLine: bothRelationLine(show),
        seriesId: show.id,
        slug: show.slug,
        title: show.title,
      };
    }),
    sharedCount: raw?.match.sharedCount ?? 0,
  };
}

type SplitItem = VisitorOverview['tasteSplit']['items'][number];

/** One genre of the taste split, theirs or yours (`theirRow`, `yourRow`) */
const splitItemOf = (side: TasteSplitGenre, row: SplitRow): SplitItem => ({
  genreName: row.genre,
  genreSlug: row.href.replace(/^\/genre\//, ''),
  ownerLabel: row.sides[0].name,
  theirCount: side.ownerCount,
  theirFraction: row.sides[0].share,
  yourCount: side.viewerCount,
  yourFraction: row.sides[1].share,
});

/** The genre each side stands out in (`theirRow`, `yourRow`) */
export function tasteSplitBlock(
  raw: TasteMatchResponse | null,
  ownerUsername: string,
): VisitorOverview['tasteSplit'] {
  const splitItems: Array<SplitItem> = [];
  if (raw?.split.theirs) {
    const row = theirRow(raw.split.theirs, ownerUsername);
    if (row) {
      splitItems.push(splitItemOf(raw.split.theirs, row));
    }
  }
  if (raw?.split.yours) {
    const row = yourRow(raw.split.yours, ownerUsername);
    if (row) {
      splitItems.push(splitItemOf(raw.split.yours, row));
    }
  }
  return { items: splitItems };
}
