import {
  type AppNotifications,
  NOTIFICATION_KINDS,
  type NotificationKind,
  type NotificationSettings,
} from '@tvseri.es/schemas';
import {
  APP_NAMES,
  CONNECTION_PROVIDERS,
  generateTmdbImageUrl,
} from '@tvseri.es/utils';

type Row = AppNotifications['rows'][number];
type Next = NotificationSettings['next'];
type Says = Pick<Row, 'line' | 'lineAt' | 'mark'>;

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

const nothing = (line: string): Says => ({ line, lineAt: null, mark: null });

const poster = (image: string): Row['mark'] =>
  image ? { image, type: 'poster' } : null;

/** "Reacher tomorrow": the day after the words is the app's to word */
const onDay = (words: string, at: number): Pick<Says, 'line' | 'lineAt'> => ({
  line: words,
  lineAt: { at, prefix: `${words} `, style: 'on-day' },
});

/** The ones that stopped, if any did: that's what the row is there for */
const syncs = ({ running, stopped }: Next['syncs']): Says => {
  const shown = stopped.length > 0 ? stopped : running;
  const [first] = shown;
  if (!first) {
    return nothing('Nothing connected yet');
  }
  const name = APP_NAMES[first];
  const line =
    stopped.length > 0
      ? shown.length === 1
        ? `${name} has stopped`
        : `${shown.length} have stopped`
      : shown.length === 1
        ? `${name} is running`
        : shown.length === 2
          ? 'Both are running'
          : `All ${shown.length} are running`;
  return {
    line,
    lineAt: null,
    mark: {
      image: generateTmdbImageUrl(CONNECTION_PROVIDERS[first].logoPath, 'w154'),
      name,
      type: 'logo',
    },
  };
};

const SAYS: Readonly<Record<NotificationKind, (next: Next) => Says>> = {
  episodes: ({ episodes }) =>
    episodes
      ? {
          ...onDay(episodes.title, episodes.at),
          mark: poster(episodes.posterImage),
        }
      : nothing('Nothing coming up'),
  finished: ({ finished }) =>
    finished
      ? {
          line: `${finished.title}, ${finished.left === 1 ? 'one' : finished.left} to go`,
          lineAt: null,
          mark: poster(finished.posterImage),
        }
      : nothing('None in progress'),
  followers: ({ followers }) =>
    followers
      ? {
          ...onDay(`@${followers.username}`, followers.at),
          mark: followers.level && { level: followers.level, type: 'level' },
        }
      : nothing('None yet'),
  seasons: ({ seasons }) =>
    seasons
      ? {
          ...onDay(
            seasons.what === 'complete'
              ? `All of ${seasons.title} is out`
              : seasons.title,
            seasons.at,
          ),
          mark: poster(seasons.posterImage),
        }
      : nothing('Nothing coming up'),
  syncs: (next) => syncs(next.syncs),
};

/** Settings' Notifications in the app: what each row is and what it'd say next */
export const notificationRows = ({ next, off }: NotificationSettings): Row[] =>
  NOTIFICATION_KINDS.map((id) => ({
    ...SAYS[id](next),
    id,
    on: !off.includes(id),
    title: TITLES[id],
  }));
