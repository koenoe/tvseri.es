import 'server-only';

import { networkBySlug } from '@tvseri.es/constants';
import { isUnavailable } from '@/lib/cache/unavailable';
import { getLandingFacts } from '@/lib/discover/data/facts';
import {
  getNetworkDetails,
  networkWordmark,
} from '@/lib/discover/data/network';
import { formatShows } from '@/lib/discover/format';
import { bestOf } from '@/lib/discover/network/bestOf';
import { networkLook, networkWash } from '@/lib/discover/network/look';
import { networkTitles } from '@/lib/discover/network/networkCopy';
import { originalsLine } from '@/lib/discover/network/originals';
import { networkRowLoaders } from '@/lib/discover/network/rows';
import { getNetworkSince } from '@/lib/discover/network/since';
import { sinceLine } from '@/lib/discover/network/sinceLine';
import { getNetworkSpotlight } from '@/lib/discover/network/spotlight';

import { AppNotFound } from '../../appRoute';
import {
  failedSection,
  landingHero,
  landingMeta,
  landingSpotlight,
  metaItems,
  perWidth,
  rowSection,
  switchSection,
  wideOnly,
} from '../landingParts';
import { settled } from '../parts';
import type { LandingParts } from './types';

type Network = NonNullable<ReturnType<typeof networkBySlug>>;

/** Rows of `networkRowLoaders` below the tile (0 is the tile's series) */
const ROW = { best: 1, originals: 3, running: 2 } as const;

/** The hero's tile (`NetworkSpotlight`); null for a network with no series */
async function networkSpotlight(networkId: number) {
  const spot = await settled(getNetworkSpotlight(networkId));
  if (isUnavailable(spot) || !spot) {
    return landingSpotlight(spot);
  }
  return landingSpotlight({
    backdrop: spot.backdrop,
    id: spot.id,
    kicker: spot.kicker,
    logo: spot.logo,
    meta: metaItems(
      ['calendar', spot.year],
      ['season', spot.seasons],
      ['tag', spot.genre],
    ),
    reason: spot.reason,
    seasons: spot.seasons,
    title: spot.title,
  });
}

/**
 * The best of, Still running and the originals (`NetworkRows`): all
 * failed while the facts are down, none without facts; the originals only
 * when it has some
 */
async function networkRows(network: Network) {
  const titles = networkTitles(network.name);
  const facts = await settled(getLandingFacts('network', network.slug));
  if (isUnavailable(facts)) {
    return [
      failedSection('row', { id: 'network-best', title: titles.best }),
      failedSection('row', { id: 'network-running', title: titles.running }),
      failedSection('row', {
        id: 'network-originals',
        title: titles.originals,
      }),
    ];
  }
  if (facts?.type !== 'network') {
    return [];
  }
  const best = bestOf(facts.bestBy);
  const loaders = networkRowLoaders(network.id, facts, best);
  const originals = originalsLine(facts.originals, facts.count, network.name);
  const bestHeading = { id: 'network-best', title: titles.best };
  return Promise.all([
    best.kind === 'tabs'
      ? switchSection(loaders, ROW.best, bestHeading, best.label, best.tabs)
      : rowSection(loaders, ROW.best, bestHeading),
    rowSection(loaders, ROW.running, {
      id: 'network-running',
      title: titles.running,
    }),
    originals
      ? rowSection(loaders, ROW.originals, {
          icon: 'variantFilmStrip',
          id: 'network-originals',
          subtitle: originals,
          title: titles.originals,
        })
      : null,
  ]);
}

/**
 * `/network/{slug}` (`NetworkHero`, `NetworkSections`): the wordmark hero
 * with its tile, then the rows. 404 for a network without a landing.
 */
export async function networkLanding(slug: string): Promise<LandingParts> {
  const network = networkBySlug(slug);
  if (!network) {
    throw new AppNotFound();
  }
  const [details, facts, firstShow, tile, sections] = await Promise.all([
    settled(getNetworkDetails(network.id)),
    settled(getLandingFacts('network', network.slug)),
    // some networks have a known year: no read for those
    network.since ? null : settled(getNetworkSince(network.id)),
    networkSpotlight(network.id),
    networkRows(network),
  ]);
  const found = isUnavailable(details) ? null : details;
  const count = isUnavailable(facts) || !facts ? null : facts.count;
  const look = networkLook(network.slug);
  const wordmark = networkWordmark(found);
  const wash = networkWash(network.slug);
  return {
    // each of the hero's reads fails on its own: its item left out
    degraded: tile.degraded || [details, facts, firstShow].some(isUnavailable),
    end: perWidth(networkTitles(network.name).end),
    ground: look.ground,
    hero: landingHero('network', {
      line: perWidth(
        network.description,
        network.phoneDescription ?? network.description,
      ),
      logo: wordmark && { ...wordmark, keepColours: look.keepLogo },
      meta: landingMeta(
        ['globe', found?.country],
        ['season', count === null ? null : formatShows(count)],
        [
          'calendar',
          wideOnly(
            isUnavailable(firstShow) ? null : sinceLine(network, firstShow),
          ),
        ],
      ),
      spotlight: tile.spotlight,
      spotlightFailed: tile.spotlightFailed,
      title: network.name,
    }),
    sections,
    wash: {
      colour: wash.colour,
      fade: wash.fade,
      phone: wash.phone,
      strength: wash.strength,
      wide: wash.desktop,
    },
  };
}
