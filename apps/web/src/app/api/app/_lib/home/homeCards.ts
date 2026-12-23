import type {
  AppCountdown,
  AppStills,
  AppWhatsOn,
  Premiere,
  StillsPick,
  WhatsOnChannel,
} from '@tvseri.es/schemas';

import { openLabel } from '@/lib/home/homeCopy';
import { countdownDate, countdownSeason } from '@/lib/home/premiereFormat';
import {
  seasonFacts,
  seasonInStills,
  seasonStills,
} from '@/lib/home/stillsCopy';
import {
  allOnLabel,
  CHANNEL_DOWN,
  CHANNEL_UP,
  CHANNELS_LABEL,
  channelLabel,
  channelNumber,
  channelScreen,
} from '@/lib/home/whatsOn';
import { landingPathFor } from '@/lib/routing/landingPath';

import { landingTarget } from '../discover/targets';
import { factsOf, showTile } from './homeTile';

/**
 * One season in stills, the Countdown and What's on as the app's answer,
 * in the words the web's cards draw, from the same pure modules.
 */

export function appCountdown(premieres: ReadonlyArray<Premiere>): AppCountdown {
  const items = premieres.map((premiere) =>
    showTile(premiere.series, {
      airDate: premiere.date,
      ...factsOf(
        ['date', countdownDate(premiere.date)],
        ['seasons', countdownSeason(premiere.kind, premiere.seasonNumber)],
      ),
    }),
  );
  return {
    items,
    links: items.map(({ title }) => ({ open: openLabel(title) })),
  };
}

export function appStills({ season, series, stills }: StillsPick): AppStills {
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

/** "All on HBO" to the network's landing (`ChannelCaption`); null without one */
const allOf = (network: WhatsOnChannel['network']) => {
  const href = landingPathFor('network', network.id);
  return href
    ? { target: landingTarget(href), text: allOnLabel(network.name) }
    : null;
};

export function appWhatsOn(
  channels: ReadonlyArray<WhatsOnChannel>,
): AppWhatsOn {
  return {
    channels: channels.map(({ network, series }, index) => ({
      all: allOf(network),
      label: channelLabel(index, network.name, series.title),
      network: {
        // the remote's mark is the square icon only (`ChannelMark`)
        icon: network.logoKind === 'icon' ? network.logo : '',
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
  };
}
