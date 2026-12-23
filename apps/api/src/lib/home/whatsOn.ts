import type { WhatsOn, WhatsOnChannel } from '@tvseri.es/schemas';
import { rotationIndex, todayUtc } from '@tvseri.es/utils';
import { fetchNetwork, getShow } from '@/lib/catalogue';
import { fetchDiscoverTvSeries } from '@/lib/tmdb/discover';
import { fetchWatchProviders } from '@/lib/tmdb/watchProviders';
import { mapSettledPartial } from '@/utils/limit';
import { logWarn } from '@/utils/logWarn';
import { hasArtwork } from './artwork';
import { type HomeBuild, type Report, readHomeBuild } from './homeBuild';
import { channelMarks, dayPickFirst } from './whatsOnParts';

/** The six channels on the remote (TMDB network ids), in display order */
const NETWORKS: ReadonlyArray<Readonly<{ id: number; name: string }>> = [
  { id: 213, name: 'Netflix' },
  { id: 49, name: 'HBO' },
  { id: 2552, name: 'Apple TV' },
  { id: 4330, name: 'Paramount+' },
  { id: 1024, name: 'Prime Video' },
  { id: 2739, name: 'Disney+' },
];

const AIRING_DAYS = 30;
/**
 * The picks a channel carries beyond its own: enough that a row above
 * showing one rarely takes the channel off the remote
 */
const CHANNEL_OTHERS = 3;

/** One show per channel: what's airing on the network now, rotating by day */
const build = async (
  date: string,
  report: Report,
): Promise<WhatsOn | undefined> => {
  const since = new Date(`${date}T00:00:00Z`);
  since.setUTCDate(since.getUTCDate() - AIRING_DAYS);
  // The service icons (one TMDB call); without them the remote's icon slots stay empty
  const providers = await fetchWatchProviders('US').catch((error: unknown) => {
    logWarn('What’s on: watch providers failed', error);
    report(1);
    return [];
  });

  /**
   * `fetchNetwork` is a stored read, so a day's build asks TMDB only for a
   * network not read this month.
   */
  const marks = async (networkId: number) => {
    const network = await fetchNetwork(networkId).catch((error: unknown) => {
      logWarn(`What’s on: network ${networkId} failed`, error);
      report(1);
      return undefined;
    });
    return channelMarks(networkId, providers, network?.logo ?? '');
  };

  const { failed, values: channels } = await mapSettledPartial(
    NETWORKS,
    async (network): Promise<WhatsOnChannel | undefined> => {
      const airing = await fetchDiscoverTvSeries({
        'air_date.gte': todayUtc(since.getTime()),
        sort_by: 'popularity.desc',
        with_networks: network.id,
      });
      // A network with nothing airing falls back to its most popular show ever
      const candidates = (
        airing.items.some(hasArtwork)
          ? airing.items
          : (
              await fetchDiscoverTvSeries({
                sort_by: 'popularity.desc',
                with_networks: network.id,
              })
            ).items
      )
        .filter(hasArtwork)
        .slice(0, 5);
      const [pick, ...others] = dayPickFirst(
        candidates,
        rotationIndex(date, candidates.length, `whats-on:${network.id}`),
      );
      if (!pick) {
        return undefined;
      }
      // discover's items carry no images: the show with its artwork (its
      // logo, the admin's picks), else the discover item as it was
      const [logo, artwork] = await Promise.all([
        marks(network.id),
        getShow(pick.id, { artwork: true }).catch((error: unknown) => {
          logWarn(`What’s on: artwork for ${pick.id} failed`, error);
          report(1);
          return undefined;
        }),
      ]);
      return {
        network: { ...network, ...logo },
        // as discover gives them (no logo): they stand in only when a row
        // above shows the pick
        others: others.slice(0, CHANNEL_OTHERS),
        series: artwork?.backdropImage ? artwork : pick,
      };
    },
  );

  report(failed);
  return channels.length > 0 ? { channels, date } : undefined;
};

/** What's on, a day build (`readHomeBuild`) */
export const fetchWhatsOn = (date: string): Promise<HomeBuild<WhatsOn>> =>
  readHomeBuild({
    build: (report) => build(date, report),
    date,
    slot: 'whats-on',
  });
