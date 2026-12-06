import type {
  AppHomeFeature,
  AppHomeToy,
  ConnectedPath,
  Feature,
  Toy,
  TvSeries,
} from '@tvseri.es/schemas';

import { archiveLine, archiveWhy } from '@/lib/home/archiveLine';
import { bingeChoices, bingeFacts } from '@/lib/home/bingeChoices';
import { pathTitle, personLabel, roleLine } from '@/lib/home/connectedByCopy';
import { deckCopy } from '@/lib/home/didYouKnowFacts';
import { COUNTDOWN_TITLE, FEATURE_TITLE, TOY_TITLE } from '@/lib/home/homeCopy';
import { countdownDate, countdownSeason } from '@/lib/home/premiereFormat';
import {
  seasonFacts,
  seasonInStills,
  seasonStills,
} from '@/lib/home/stillsCopy';
import { VERSUS_HINT, VERSUS_LINE } from '@/lib/home/versusCopy';
import { compareRows } from '@/lib/home/versusRows';
import { endOf, startOf } from '@/lib/home/viewerPaths';
import { channelLabel, channelNumber } from '@/lib/home/whatsOn';
import { setIn } from '@/lib/home/whereSetCopy';

import { showTile } from './homeTile';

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

/** The calculator's shows (`bingeChoices`), each with its series' tile */
function binge(feature: Of<'binge'>): FeatureParts['binge'] {
  const series = new Map<number, TvSeries>([
    [feature.series.id, feature.series],
    ...(feature.shows ?? []).map(
      (show) => [show.series.id, show.series] as const,
    ),
  ]);
  const choices = bingeChoices(feature).flatMap((choice) => {
    const show = series.get(choice.id);
    return show
      ? [
          {
            facts: bingeFacts(choice),
            runtime: choice.runtime,
            seasons: [...choice.seasons],
            show: showTile(show),
          },
        ]
      : [];
  });
  return choices.length > 0 ? { choices } : null;
}

/** Never without artwork, as the web's Countdown (the API leaves those out) */
function countdown(feature: Of<'countdown'>): FeatureParts['countdown'] {
  const items = feature.premieres
    .filter((premiere) => !!premiere.series.backdropImage)
    .map((premiere) =>
      showTile(premiere.series, {
        airDate: premiere.date,
        facts: [
          countdownDate(premiere.date),
          countdownSeason(premiere.kind, premiere.seasonNumber),
        ],
      }),
    );
  return items.length > 0 ? { items } : null;
}

function didYouKnow(feature: Of<'did-you-know'>): FeatureParts['didYouKnow'] {
  if (feature.facts.length === 0) {
    return null;
  }
  const copy = deckCopy(feature.facts);
  return {
    facts: feature.facts.map((fact, index) => ({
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

function featureParts(feature: Feature): FeatureParts | null {
  switch (feature.kind) {
    case 'archive':
      return {
        ...NO_FEATURE,
        archive: {
          line: archiveLine(feature),
          show: showTile(feature.series),
          why: archiveWhy(feature),
        },
      };
    case 'binge': {
      const part = binge(feature);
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

/** Today's feature as the app draws it; null when the web draws nothing */
export function appFeature(feature: Feature): AppHomeFeature | null {
  const parts = featureParts(feature);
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
      roles,
    };
  });

function toyParts(toy: Toy): ToyParts | null {
  switch (toy.kind) {
    case 'connected-by':
      return toy.paths.length > 0
        ? {
            ...NO_TOY,
            connectedBy: {
              paths: toy.paths.map((path) => ({
                nodes: nodesOf(path),
                title: pathTitle(
                  startOf(path)?.title ?? '',
                  endOf(path)?.title ?? '',
                ),
              })),
            },
          }
        : null;
    case 'versus':
      // signed out: the deck is everyone's, so the line can't say "you haven't seen either"
      return toy.pairs.length > 0
        ? {
            ...NO_TOY,
            versus: {
              hint: VERSUS_HINT,
              line: VERSUS_LINE.signedOut,
              pairs: toy.pairs.map((pair) => ({
                left: {
                  id: pair.left.id,
                  poster: pair.left.posterImage,
                  title: pair.left.title,
                },
                right: {
                  id: pair.right.id,
                  poster: pair.right.posterImage,
                  title: pair.right.title,
                },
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
                label: channelLabel(index, network.name, series.title),
                network: {
                  // the remote's mark is the square icon only (`ChannelMark`)
                  icon: network.logoKind === 'icon' ? network.logo : '',
                  id: network.id,
                  name: network.name,
                  wordmark: network.wordmark,
                },
                number: channelNumber(index),
                show: showTile(series),
              })),
            },
          }
        : null;
    case 'where-set':
      return toy.places.length > 0
        ? {
            ...NO_TOY,
            whereSet: {
              places: toy.places.map((place) => ({
                chip: setIn(place.name),
                lat: place.lat,
                lng: place.lng,
                name: place.name,
                shows: [place.series, ...place.others].map((series) =>
                  showTile(series),
                ),
                slug: place.slug,
              })),
              start: Math.max(
                0,
                toy.places.findIndex((place) => place.slug === toy.featured),
              ),
            },
          }
        : null;
  }
}

/** Today's toy as the app draws it; null when the web draws nothing */
export function appToy(toy: Toy): AppHomeToy | null {
  const parts = toyParts(toy);
  return parts
    ? { ...parts, kind: toy.kind, label: TOY_TITLE[toy.kind] }
    : null;
}
