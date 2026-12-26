import {
  type AppNotifications,
  type ConnectionService,
  episodeCode,
  NOTIFICATION_KINDS,
  type NotificationKind,
  type NotificationSettings,
} from '@tvseri.es/schemas';
import {
  APP_NAMES,
  CONNECTION_PROVIDERS,
  generateTmdbImageUrl,
} from '@tvseri.es/utils';

import { connectOrder } from '@/lib/connections/connectOrder';

type Row = AppNotifications['rows'][number];
type Picture<Type extends Row['picture']['type']> = Extract<
  Row['picture'],
  { type: Type }
>;
type Next = NotificationSettings['next'];
type Art = NotificationSettings['art'];
type Says = Pick<Row, 'line' | 'lineAt' | 'picture'>;
type Line = Pick<Row, 'line' | 'lineAt'>;

export const NOTIFICATIONS_LEDE = 'Choose what you want to hear about.';

export const NOTIFICATION_CARDS: AppNotifications['words'] = {
  denied: {
    action: 'Open Settings',
    line: 'Turn them on there first.',
    title: 'Off in iOS',
  },
  unasked: {
    action: 'Turn on',
    line: 'iOS asks you once.',
    title: 'Not on yet',
  },
};

const TITLES: Readonly<Record<NotificationKind, string>> = {
  episodes: 'New episodes',
  finished: 'Finished series',
  followers: 'New followers',
  seasons: 'New seasons',
  syncs: 'Stopped syncs',
};

const only = (line: string): Line => ({ line, lineAt: null });

/** "Reacher tomorrow": the day after the words is the app's to word */
const onDay = (words: string, at: number): Line => ({
  line: words,
  lineAt: { at, prefix: `${words} `, style: 'on-day' },
});

/** The most services one picture holds */
const LOGOS = 2;

const servicesPicture = (
  services: ReadonlyArray<ConnectionService>,
  state: Picture<'services'>['state'],
): Picture<'services'> => ({
  logos: services.slice(0, LOGOS).map((service) => ({
    image: generateTmdbImageUrl(CONNECTION_PROVIDERS[service].logoPath, 'w154'),
    name: APP_NAMES[service],
  })),
  state,
  type: 'services',
});

/** The ones that stopped, if any did: that's what the row is there for */
const syncs = ({ running, stopped }: Next['syncs']): Says => {
  const state = stopped.length > 0 ? 'stopped' : 'running';
  const shown = state === 'stopped' ? stopped : running;
  const [first] = shown;
  if (!first) {
    return {
      ...only('Nothing connected\u00a0yet'),
      picture: servicesPicture(connectOrder([], { manual: false }), 'none'),
    };
  }
  const name = APP_NAMES[first];
  const line =
    state === 'stopped'
      ? shown.length === 1
        ? `${name} has stopped`
        : `${shown.length} have stopped`
      : shown.length === 1
        ? `${name} is running`
        : shown.length === 2
          ? 'Both are running'
          : `All ${shown.length} are running`;
  return { ...only(line), picture: servicesPicture(shown, state) };
};

const seasons = (next: Next['seasons'], followed: Art['followed']): Says =>
  next
    ? {
        ...onDay(
          next.what === 'complete' ? `All of ${next.title}` : next.title,
          next.at,
        ),
        picture: { ahead: true, image: next.posterImage, type: 'season' },
      }
    : {
        ...only('Nothing coming up'),
        picture: {
          ahead: false,
          image: followed[0]?.posterImage ?? '',
          type: 'season',
        },
      };

const episodes = (next: Next['episodes'], followed: Art['followed']): Says =>
  next
    ? {
        ...onDay(next.title, next.at),
        picture: {
          code: episodeCode({
            episodeNumber: next.episode,
            seasonNumber: next.season,
          }),
          image: next.image,
          type: 'episode',
        },
      }
    : {
        ...only('Nothing coming up'),
        picture: {
          code: null,
          // The first is New seasons' own
          image: (followed[1] ?? followed[0])?.backdropImage ?? '',
          type: 'episode',
        },
      };

/** "Dark, 2 to go"; no-break spaces keep its end on one line */
const toGo = ({ left, title }: NonNullable<Next['finished']>) =>
  `${title}, ${left === 1 ? 'one' : left}\u00a0to\u00a0go`;

const finished = (
  next: Next['finished'],
  own: Art['finished'],
  popular: Art['finished'],
): Says => {
  const isNew = !next && own.length === 0;
  return {
    ...only(next ? toGo(next) : 'None in progress'),
    picture: {
      behind: (isNew ? popular : own).map((image) => ({
        image,
        seen: !isNew,
      })),
      next: next && {
        done: next.total - next.left,
        image: next.posterImage,
        total: next.total,
      },
      type: 'finished',
    },
  };
};

const followers = (next: Next['followers']): Says => ({
  ...(next ? onDay(`@${next.username}`, next.at) : only('None yet')),
  picture: {
    level: next?.level ?? null,
    type: 'member',
    username: next?.username ?? null,
  },
});

/**
 * Settings' Notifications in the app: what each row is, what it'd say next
 * and its picture. `popular` stands in where the member has none of their own.
 */
export const notificationRows = (
  { art, next, off }: NotificationSettings,
  popular: Art = { finished: [], followed: [] },
): Row[] => {
  const followed = art.followed.length > 0 ? art.followed : popular.followed;
  const says: Readonly<Record<NotificationKind, Says>> = {
    episodes: episodes(next.episodes, followed),
    finished: finished(next.finished, art.finished, popular.finished),
    followers: followers(next.followers),
    seasons: seasons(next.seasons, followed),
    syncs: syncs(next.syncs),
  };
  return NOTIFICATION_KINDS.map((id) => ({
    ...says[id],
    id,
    on: !off.includes(id),
    title: TITLES[id],
  }));
};
