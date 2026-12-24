import 'server-only';

import type {
  AppProfileLedger,
  Ledger,
  LedgerDetail,
  LedgerShow,
} from '@tvseri.es/schemas';
import type { ViewerContext } from '@/auth/viewerContext';
import { apiFetch } from '@/lib/api/client';
import { airedLabel, seasonRuns } from '@/lib/profile/ledgerLines';
import { loadSeriesOrNull } from '@/lib/series/loaders';
import { AppNotFound } from '../appRoute';
import { optionalRead } from '../optionalRead';

function runsForSeason(
  totalEpisodes: number,
  openEpisodes: ReadonlyArray<number>,
): AppProfileLedger['seasons'][number]['runs'] {
  const holes = openEpisodes.map((episode) => ({
    episode,
    state: 'open' as const,
  }));
  const steps = Math.max(totalEpisodes, ...openEpisodes, 1);
  return seasonRuns(totalEpisodes, holes).map((run) => {
    const from = Math.max(1, Math.round((run.left / 100) * steps) + 1);
    const count = Math.max(1, Math.round((run.width / 100) * steps));
    return {
      from,
      kind: 'watched' as const,
      to: from + count - 1,
    };
  });
}

export async function buildLedgerAnswer(
  accessToken: string,
  show: LedgerShow,
  throwOnPrimaryError = false,
): Promise<AppProfileLedger | null> {
  const detailPromise = apiFetch<LedgerDetail>('/me/ledger/:id', {
    accessToken,
    params: { id: show.seriesId },
  });
  const [detail, series] = await Promise.all([
    throwOnPrimaryError ? detailPromise : optionalRead(detailPromise),
    optionalRead(loadSeriesOrNull(show.seriesId)),
  ]);
  if (!detail) {
    return null;
  }

  const holesBySeason = new Map<number, number[]>();
  for (const hole of detail.episodes) {
    const list = holesBySeason.get(hole.season) ?? [];
    list.push(hole.episode);
    holesBySeason.set(hole.season, list);
  }

  const regularSeasons = (series?.seasons ?? []).filter(
    (s) => s.seasonNumber > 0,
  );
  const unaired = new Set(
    regularSeasons.filter((s) => !s.hasAired).map((s) => s.seasonNumber),
  );
  const seasonEpisodeTotals = new Map<number, number>(
    regularSeasons.map((s) => [s.seasonNumber, s.numberOfEpisodes ?? 1]),
  );

  const seasons: AppProfileLedger['seasons'][number][] = [];
  for (let s = 1; s <= show.seasonCount; s += 1) {
    const open = holesBySeason.get(s) ?? [];
    const total = Math.max(seasonEpisodeTotals.get(s) ?? 1, ...open, 1);
    seasons.push({
      episodeCount: total,
      runs: unaired.has(s) ? [] : runsForSeason(total, open),
      season: s,
    });
  }

  return {
    holes: detail.episodes.map((ep) => ({
      airDate: ep.airDate,
      airDateText: airedLabel(ep.airDate),
      code: ep.code,
      episode: ep.episode,
      season: ep.season,
    })),
    openCount: show.missingCount,
    poster: show.posterImage,
    seasonCount: show.seasonCount,
    seasons,
    seriesId: show.seriesId,
    title: show.title,
  };
}

/** `GET /api/app/me/ledger/[id]`: gap details for one ledger show. */
export async function answerProfileLedger(
  viewer: ViewerContext,
  rawSeriesId: string,
): Promise<AppProfileLedger> {
  const seriesId = Number(rawSeriesId);
  if (!Number.isSafeInteger(seriesId) || seriesId <= 0) {
    throw new AppNotFound();
  }
  const ledger = await apiFetch<Ledger>('/me/ledger', {
    accessToken: viewer.accessToken,
  });
  const show = ledger.shows.find((item) => item.seriesId === seriesId);
  if (!show) {
    throw new AppNotFound();
  }
  const answer = await buildLedgerAnswer(viewer.accessToken, show, true);
  if (!answer) {
    throw new AppNotFound();
  }
  return answer;
}
