import type {
  AppHomeFeature,
  AppHomeToy,
  ConnectedPath,
  Feature,
  Toy,
  VersusSide,
  WhatsOnChannel,
  WherePlace,
} from '@tvseri.es/schemas';

import { archiveLine, archiveWhy } from '@/lib/home/archiveLine';
import {
  ANOTHER_PATH_LABEL,
  pathTitle,
  personLabel,
  roleLine,
} from '@/lib/home/connectedByCopy';
import { deckCopy } from '@/lib/home/didYouKnowFacts';
import {
  COUNTDOWN_TITLE,
  FEATURE_TITLE,
  openLabel,
  TOY_TITLE,
} from '@/lib/home/homeCopy';
import { countdownDate, countdownSeason } from '@/lib/home/premiereFormat';
import {
  seasonFacts,
  seasonInStills,
  seasonStills,
} from '@/lib/home/stillsCopy';
import {
  ANOTHER_PAIR_LABEL,
  VERSUS_HINT,
  VERSUS_LINE,
} from '@/lib/home/versusCopy';
import { compareRows } from '@/lib/home/versusRows';
import { endOf, startOf } from '@/lib/home/viewerPaths';
import {
  allOnLabel,
  CHANNEL_DOWN,
  CHANNEL_UP,
  CHANNELS_LABEL,
  channelLabel,
  channelNumber,
  channelScreen,
} from '@/lib/home/whatsOn';
import {
  MAP_LABEL,
  nextSetIn,
  previousSetIn,
  setIn,
  setInLabel,
} from '@/lib/home/whereSetCopy';

import { landingPathFor } from '@/lib/routing/landingPath';

import { landingTarget } from '../discover/targets';
import { appBinge } from './homeBinge';
import { factsOf, showTile } from './homeTile';

/**
 * The day's feature and toy as the app's answer, in the words the web's
 * cards draw (`Feature`, `Toy`), from the same pure modules. A card the
 * web draws as nothing (no facts, no channels…) is null: no section.
 */

type FeatureParts = Omit<AppHomeFeature, 'kind' | 'label'>;
type ToyParts = Omit<AppHomeToy, 'kind' | 'label'>;

const NO_FEATURE: FeatureParts = {
  archive: null,
  binge: null,
  countdown: null,
  didYouKnow: null,
  stills: null,
};

const NO_TOY: ToyParts = {
  connectedBy: null,
  versus: null,
  whatsOn: null,
  whereSet: null,
};

type Of<K extends Feature['kind']> = Extract<Feature, Readonly<{ kind: K }>>;

/** Never without artwork, as the web's Countdown (the API leaves those out) */
function countdown(feature: Of<'countdown'>): FeatureParts['countdown'] {
  const items = feature.premieres
    .filter((premiere) => !!premiere.series.backdropImage)
    .map((premiere) =>
      showTile(premiere.series, {
        airDate: premiere.date,
        ...factsOf(
          ['date', countdownDate(premiere.date)],
          ['seasons', countdownSeason(premiere.kind, premiere.seasonNumber)],
        ),
      }),
    );
  return items.length > 0
    ? { items, links: items.map(({ title }) => ({ open: openLabel(title) })) }
    : null;
}

function didYouKnow(feature: Of<'did-you-know'>): FeatureParts['didYouKnow'] {
  if (feature.facts.length === 0) {
    return null;
  }
  const copy = deckCopy(feature.facts);
  return {
    facts: feature.facts.map((fact, index) => ({
      open: openLabel(fact.series.title),
      show: showTile(fact.series),
      text: copy[index]?.text ?? '',
      unit: copy[index]?.unit ?? '',
      value: copy[index]?.value ?? '',
    })),
  };
}

function stills({
  season,
  series,
  stills,
}: Of<'stills'>): FeatureParts['stills'] {
  return {
    facts: seasonFacts(season),
    open: openLabel(series.title),
    season: { number: season.seasonNumber, poster: season.posterImage },
    show: showTile(series),
    stills: seasonStills({
      seasonNumber: season.seasonNumber,
      seriesTitle: series.title,
      stills,
    }).map((still) => ({ ...still })),
    title: `${series.title}, ${seasonInStills(season.seasonNumber)}`,
  };
}

function featureParts(feature: Feature, day: string): FeatureParts | null {
  switch (feature.kind) {
    case 'archive':
      return {
        ...NO_FEATURE,
        archive: {
          line: archiveLine(feature),
          open: openLabel(feature.series.title),
          show: showTile(feature.series),
          why: archiveWhy(feature),
        },
      };
    case 'binge': {
      const part = appBinge(feature, day);
      return part ? { ...NO_FEATURE, binge: part } : null;
    }
    case 'countdown': {
      const part = countdown(feature);
      return part ? { ...NO_FEATURE, countdown: part } : null;
    }
    case 'did-you-know': {
      const part = didYouKnow(feature);
      return part ? { ...NO_FEATURE, didYouKnow: part } : null;
    }
    case 'stills':
      return { ...NO_FEATURE, stills: stills(feature) };
  }
}

/**
 * Today's feature as the app draws it, for `day` (the Binge calculator's
 * tonight); null when the web draws nothing
 */
export function appFeature(
  feature: Feature,
  day: string,
): AppHomeFeature | null {
  const parts = featureParts(feature, day);
  if (!parts) {
    return null;
  }
  const label =
    feature.kind === 'countdown'
      ? COUNTDOWN_TITLE
      : FEATURE_TITLE[feature.kind];
  return { ...parts, kind: feature.kind, label };
}

/** A chain's steps: series, person, series, person, series */
const nodesOf = (path: ConnectedPath) =>
  path.nodes.map((node) => {
    if (node.type === 'show') {
      return {
        id: node.series.id,
        image: node.series.posterImage,
        kind: 'show' as const,
        label: node.series.title,
        name: node.series.title,
        open: openLabel(node.series.title),
        roles: '',
      };
    }
    const { person } = node;
    const roles = roleLine(person.characters);
    return {
      id: person.id,
      image: person.image,
      kind: 'person' as const,
      label: personLabel(person.name, roles),
      name: person.name,
      open: '',
      roles,
    };
  });

const versusSide = (side: VersusSide) => ({
  id: side.id,
  open: openLabel(side.title),
  poster: side.posterImage,
  title: side.title,
});

/** "All on HBO" to the network's landing (`ChannelCaption`); null without one */
const allOf = (network: WhatsOnChannel['network']) => {
  const href = landingPathFor('network', network.id);
  return href
    ? { target: landingTarget(href), text: allOnLabel(network.name) }
    : null;
};

/** A place's series (the day's pick first), with the tile's words */
const placeOf = (place: WherePlace) => {
  const shows = [place.series, ...place.others];
  return {
    chip: setIn(place.name),
    lat: place.lat,
    links: shows.map((series) => ({
      label: setInLabel(series.title, place.name),
      open: openLabel(series.title),
    })),
    lng: place.lng,
    name: place.name,
    next: nextSetIn(place.name),
    previous: previousSetIn(place.name),
    shows: shows.map((series) => showTile(series)),
    slug: place.slug,
  };
};

export const connectedByOf = (paths: ReadonlyArray<ConnectedPath>) => ({
  another: ANOTHER_PATH_LABEL,
  paths: paths.map((path) => ({
    nodes: nodesOf(path),
    title: pathTitle(startOf(path)?.title ?? '', endOf(path)?.title ?? ''),
  })),
});

function toyParts(toy: Toy, signedIn: boolean): ToyParts | null {
  switch (toy.kind) {
    case 'connected-by':
      return toy.paths.length > 0
        ? {
            ...NO_TOY,
            connectedBy: connectedByOf(toy.paths),
          }
        : null;
    case 'versus':
      // signed in, the deck is only series new to the viewer, so the line
      // can say "you haven't seen either"; signed out it is everyone's
      return toy.pairs.length > 0
        ? {
            ...NO_TOY,
            versus: {
              another: ANOTHER_PAIR_LABEL,
              hint: VERSUS_HINT,
              line: signedIn ? VERSUS_LINE.signedIn : VERSUS_LINE.signedOut,
              pairs: toy.pairs.map((pair) => ({
                left: versusSide(pair.left),
                right: versusSide(pair.right),
                rows: compareRows(pair).map((row) => ({ ...row })),
              })),
            },
          }
        : null;
    case 'whats-on':
      return toy.channels.length > 0
        ? {
            ...NO_TOY,
            whatsOn: {
              channels: toy.channels.map(({ network, series }, index) => ({
                all: allOf(network),
                label: channelLabel(index, network.name, series.title),
                network: {
                  // the remote's mark is the square icon only (`ChannelMark`)
                  icon: network.logoKind === 'icon' ? network.logo : '',
                  id: network.id,
                  name: network.name,
                  wordmark: network.wordmark,
                },
                number: channelNumber(index),
                open: openLabel(series.title),
                screen: channelScreen(channelNumber(index)),
                show: showTile(series),
              })),
              down: CHANNEL_DOWN,
              list: CHANNELS_LABEL,
              up: CHANNEL_UP,
            },
          }
        : null;
    case 'where-set':
      return toy.places.length > 0
        ? {
            ...NO_TOY,
            whereSet: {
              map: MAP_LABEL,
              places: toy.places.map(placeOf),
              start: Math.max(
                0,
                toy.places.findIndex((place) => place.slug === toy.featured),
              ),
            },
          }
        : null;
  }
}

/**
 * Today's toy as the app draws it; null when the web draws nothing.
 * `signedIn`: the toy of a viewer's own plan (`/home/me`)
 */
export function appToy(toy: Toy, signedIn: boolean): AppHomeToy | null {
  const parts = toyParts(toy, signedIn);
  return parts
    ? { ...parts, kind: toy.kind, label: TOY_TITLE[toy.kind] }
    : null;
}
