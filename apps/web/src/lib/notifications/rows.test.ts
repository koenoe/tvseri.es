import type {
  NotificationKind,
  NotificationSettings,
} from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import { notificationRows } from './rows';

const NOTHING: NotificationSettings = {
  art: { finished: [], followed: [] },
  next: {
    episodes: null,
    finished: null,
    followers: null,
    seasons: null,
    syncs: { running: [], stopped: [] },
  },
  off: [],
};

const pictureOf = (
  kind: NotificationKind,
  settings: Partial<Pick<NotificationSettings, 'art' | 'next'>>,
  popular?: NotificationSettings['art'],
) =>
  notificationRows({ ...NOTHING, ...settings }, popular).find(
    ({ id }) => id === kind,
  )?.picture;

const syncRow = (syncs: NotificationSettings['next']['syncs']) => {
  const [row] = notificationRows({
    ...NOTHING,
    next: { ...NOTHING.next, syncs },
  });
  return [
    row?.line,
    row?.picture.type === 'services' &&
      `${row.picture.state}: ${row.picture.logos.map(({ name }) => name).join(', ')}`,
  ];
};

describe('Stopped syncs', () => {
  it('counts what runs, and shows only the ones that stopped', () => {
    expect(syncRow({ running: ['netflix'], stopped: [] })).toEqual([
      'Netflix is running',
      'running: Netflix',
    ]);
    expect(syncRow({ running: ['netflix', 'prime'], stopped: [] })).toEqual([
      'Both are running',
      'running: Netflix, Prime Video',
    ]);
    expect(
      syncRow({ running: ['bbc', 'netflix', 'prime'], stopped: [] }),
    ).toEqual(['All 3 are running', 'running: BBC iPlayer, Netflix']);
    expect(syncRow({ running: ['netflix'], stopped: ['prime'] })).toEqual([
      'Prime Video has stopped',
      'stopped: Prime Video',
    ]);
    expect(syncRow({ running: [], stopped: ['netflix', 'prime'] })).toEqual([
      '2 have stopped',
      'stopped: Netflix, Prime Video',
    ]);
  });
});

describe('a row with nothing ahead', () => {
  const popular = {
    finished: ['popular-1', 'popular-2'],
    followed: [{ backdropImage: 'popular-b', posterImage: 'popular-p' }],
  };

  it('shows a series they follow, another for each row', () => {
    const art = {
      finished: [],
      followed: [
        { backdropImage: 'b1', posterImage: 'p1' },
        { backdropImage: 'b2', posterImage: 'p2' },
      ],
    };
    expect(pictureOf('seasons', { art }, popular)).toMatchObject({
      ahead: false,
      image: 'p1',
    });
    expect(pictureOf('episodes', { art }, popular)).toMatchObject({
      code: null,
      image: 'b2',
    });
  });

  it('ticks only what they finished', () => {
    const art = { finished: ['own'], followed: [] };
    expect(pictureOf('finished', { art }, popular)).toMatchObject({
      behind: [{ image: 'own', seen: true }],
    });
    expect(pictureOf('finished', {}, popular)).toMatchObject({
      behind: [
        { image: 'popular-1', seen: false },
        { image: 'popular-2', seen: false },
      ],
    });
  });

  it('keeps popular ones away from a series they are finishing', () => {
    const finished = {
      left: 2,
      posterImage: 'p',
      seriesId: 1,
      title: 'Dark',
      total: 26,
    };
    const next = { ...NOTHING.next, finished };
    expect(pictureOf('finished', { next }, popular)).toEqual({
      behind: [],
      next: { done: 24, image: 'p', total: 26 },
      type: 'finished',
    });
  });
});
