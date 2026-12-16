import { PLEX_WATCH_PROVIDER } from '@tvseri.es/constants';
import { compareTitles } from '@tvseri.es/import';
import {
  type Episode,
  episodeCode,
  type PlexMetadata,
  PlexMetadataSchema,
  type ScrobbleEvent,
  type TvSeries,
} from '@tvseri.es/schemas';
import type {
  Context,
  SQSBatchResponse,
  SQSEvent,
  SQSRecord,
} from 'aws-lambda';
import * as v from 'valibot';

import { readShow } from '@/lib/catalogue';
import { isLiveUser } from '@/lib/db/user';
import { eachRecordInTime } from '@/lib/sqs';
import { findByExternalId, searchTvSeries } from '@/lib/tmdb/discover';
import { fetchTvSeriesEpisode } from '@/lib/tmdb/seasons';
import { recordMarks } from '@/lib/watchLog';

type EpisodeWithTvSeriesId = Episode & { tvSeriesId: number };

/**
 * The ids TMDB can find an episode by. Plex's `tmdb://` Guid is the
 * episode's own TMDB id, which no TMDB endpoint looks up.
 */
type ExternalIds = Readonly<{ imdb_id?: string; tvdb_id?: string }>;

type Metadata = Readonly<{
  seriesTitle?: string;
  episodeNumber?: number;
  seasonNumber?: number;
  year?: number;
  externalIds?: ExternalIds;
}>;

function normalizePlexMetadata(metadata: PlexMetadata): Metadata {
  const extractExternalId = (guids: PlexMetadata['Guid'], prefix: string) => {
    return guids
      ?.find((guid) => guid.id.startsWith(`${prefix}://`))
      ?.id.replace(`${prefix}://`, '');
  };

  const externalIds: ExternalIds = {
    imdb_id: extractExternalId(metadata.Guid, 'imdb'),
    tvdb_id: extractExternalId(metadata.Guid, 'tvdb'),
  };

  return {
    episodeNumber: metadata.index,
    externalIds: Object.values(externalIds).some(Boolean)
      ? externalIds
      : undefined,
    seasonNumber: metadata.parentIndex,
    seriesTitle: metadata.grandparentTitle,
    year: metadata.year,
  };
}

const processScrobble = async (record: SQSRecord) => {
  const payload = JSON.parse(record.body) as ScrobbleEvent;

  // Only Plex is handled; the webhook route already refuses other providers
  if (!payload.metadata.plex) {
    return;
  }

  // The route validated it; a message it didn't (from before the check, or
  // a redrive) is dropped: retrying can't make it valid
  const plex = v.safeParse(PlexMetadataSchema, payload.metadata.plex);
  if (!plex.success) {
    console.error(
      `Invalid Plex metadata in ${record.messageId}, skipping | User: ${payload.userId}`,
    );
    return;
  }

  const metadata = normalizePlexMetadata(plex.output);

  let episode: Episode | undefined;
  let tvSeries: TvSeries | undefined;

  if (metadata.externalIds) {
    // imdb first, tvdb only when imdb has no match: most scrobbles resolve
    // with one TMDB call
    for (const source of ['imdb_id', 'tvdb_id'] as const) {
      const id = metadata.externalIds[source];
      if (!id) {
        continue;
      }

      const result = await findByExternalId({
        externalId: id,
        externalSource: source,
      });
      const externalEpisode = result?.episodes[0] as
        | EpisodeWithTvSeriesId
        | undefined;

      if (externalEpisode) {
        episode = externalEpisode;
        // Through the copy the write reads its names from: one TMDB read
        tvSeries = await readShow(externalEpisode.tvSeriesId, 'mark');
        break;
      }
    }
  }

  // As in the imports, a doubtful match is never written: only the one show
  // with exactly that title.
  const { episodeNumber, seasonNumber, seriesTitle } = metadata;
  const canSearch =
    !!seriesTitle && seasonNumber !== undefined && episodeNumber !== undefined;
  let titleMatches: number | undefined;
  if (!episode && canSearch) {
    const named = (
      await searchTvSeries(seriesTitle, { year: metadata.year })
    ).filter((result) => compareTitles(result.title, seriesTitle) === 'exact');
    titleMatches = named.length;
    const [only] = named;
    if (only && named.length === 1) {
      // TMDB itself, not the season copy (up to an hour old): a new
      // episode missing from the copy would skip the watch for good
      const found = await fetchTvSeriesEpisode(
        only.id,
        seasonNumber,
        episodeNumber,
      );
      if (found) {
        episode = found;
        tvSeries = only;
      }
    }
  }

  if (!episode || !tvSeries) {
    const byIds = metadata.externalIds
      ? 'no episode found by its IMDb/TVDB id'
      : 'no IMDb/TVDB id';
    const byTitle = !canSearch
      ? 'no title with season and episode numbers to search'
      : titleMatches === 1
        ? `no S${seasonNumber}E${episodeNumber} in the one show titled that way`
        : titleMatches === 0
          ? 'no show with that exact title'
          : `doubtful title match: ${titleMatches} shows`;
    // An episode found by id whose show TMDB didn't give skips the search
    const reason = episode
      ? 'episode found by its IMDb/TVDB id, but not its show'
      : `${byIds}; ${byTitle}`;
    // The validated fields only: a message from before the route checked it
    // holds everything the media server sent
    console.error(
      `${reason}, skipping`,
      JSON.stringify({ plex: plex.output, userId: payload.userId }),
    );
    return;
  }

  // Read last, just before the write: a scrobble queued before the account
  // was deleted (a retry, or a DLQ redrive) must not bring watches back
  if (!(await isLiveUser(payload.userId))) {
    console.log(
      `Account gone or being deleted, skipping ${record.messageId} | User: ${payload.userId}`,
    );
    return;
  }

  await recordMarks(
    payload.userId,
    [
      {
        // recordMarks stores TMDB's names and images by these numbers
        episode: {
          episodeNumber: episode.episodeNumber,
          runtime: episode.runtime,
          seasonNumber: episode.seasonNumber,
        },
        tvSeries,
        // When the scrobble was queued, not processed: retries, duplicate
        // deliveries and DLQ redrives keep the real date (and stay idempotent)
        watchedAt: Number(record.attributes.SentTimestamp),
        watchProvider: PLEX_WATCH_PROVIDER,
      },
    ],
    { writer: 'scrobble' },
  );

  console.log(
    `[SUCCESS] Plex | ${tvSeries.title} - ${episodeCode(episode)} "${episode.title}" | User: ${payload.userId}`,
  );
};

// One scrobble's worst case: TMDB reads with their retries (~13.5 s). The
// write reads the show and season it stores names from through their stored
// copies: a cold scrobble adds the season read (and, found by title, the
// show's), a warm one none
const SCROBBLE_RESERVE_MS = 15_000;

/**
 * Each message is handled on its own, so one failing scrobble is retried
 * (and eventually sent to the DLQ) without re-running the others.
 */
export const handler = (
  event: SQSEvent,
  context: Context,
): Promise<SQSBatchResponse> =>
  eachRecordInTime(
    event,
    context,
    SCROBBLE_RESERVE_MS,
    processScrobble,
    'SCROBBLE',
  );
