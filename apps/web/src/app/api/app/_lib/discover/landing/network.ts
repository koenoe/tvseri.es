import 'server-only';

import { networkBySlug } from '@tvseri.es/constants';

import { getLandingFacts } from '@/app/(site)/_discover/data/facts';
import {
  DEFAULT_LOGO_RATIO,
  getNetworkDetails,
} from '@/app/(site)/_discover/data/network';
import { networkRowLoaders } from '@/app/(site)/network/_data/rows';
import { getNetworkSince } from '@/app/(site)/network/_data/since';
import { getNetworkSpotlight } from '@/app/(site)/network/_data/spotlight';
import { isUnavailable } from '@/lib/cache/unavailable';
import { formatShows } from '@/lib/discover/format';
import { bestOf } from '@/lib/discover/network/bestOf';
import { networkLook } from '@/lib/discover/network/look';
import { networkTitles } from '@/lib/discover/network/networkCopy';
import { originalsLine } from '@/lib/discover/network/originals';
import { sinceLine } from '@/lib/discover/network/sinceLine';

import { AppNotFound } from '../../appRoute';
import {
  failedSection,
  landingHero,
  landingSpotlight,
  metaItems,
  rowSection,
  switchSection,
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
    return spot;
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
  const [details, facts, firstShow, spotlight, sections] = await Promise.all([
    settled(getNetworkDetails(network.id)),
    settled(getLandingFacts('network', network.slug)),
    // some networks have a known year: no read for those
    network.since ? null : settled(getNetworkSince(network.id)),
    networkSpotlight(network.id),
    networkRows(network),
  ]);
  const found = isUnavailable(details) ? null : details;
  const count = isUnavailable(facts) || !facts ? null : facts.count;
  return {
    // each of the hero's reads fails on its own: its item left out
    degraded: [details, facts, firstShow, spotlight].some(isUnavailable),
    end: networkTitles(network.name).end,
    ground: networkLook(network.slug).ground,
    hero: landingHero('network', {
      line: network.phoneDescription ?? network.description,
      logo: found?.logo
        ? {
            ratio: found.logoRatio ?? DEFAULT_LOGO_RATIO,
            silhouette: found.logoSilhouette,
            src: found.logo,
          }
        : null,
      meta: metaItems(
        ['globe', found?.country],
        ['season', count === null ? null : formatShows(count)],
        [
          'calendar',
          isUnavailable(firstShow) ? null : sinceLine(network, firstShow),
        ],
      ),
      spotlight: isUnavailable(spotlight) ? null : spotlight,
      title: network.name,
    }),
    sections,
  };
}
