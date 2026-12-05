import { describe, expect, it } from 'vitest';

import { bigKey, smallKeys, snoozeKey, stopKey, waitKey } from './keys';
import type { RemoteEpisode } from './types';

const BEAR: ReadonlyArray<RemoteEpisode> = [
  { episodeNumber: 5, seasonNumber: 3, still: '/e5.jpg', title: 'Children' },
  { episodeNumber: 6, seasonNumber: 3, still: '/e6.jpg', title: 'Napkins' },
  { episodeNumber: 7, seasonNumber: 3, still: null, title: 'Legacy' },
];

const E5 = { episodeNumber: 5, seasonNumber: 3 };

/** The White Lotus's S04, as the show page hands it to the key */
const WHITE_LOTUS = {
  confidence: 'low',
  spoken: 'Season 4, probably 2027, low confidence',
  text: 'S04 · probably 2027',
} as const;

describe('bigKey', () => {
  it('shows the episode it will mark: still, code and title', () => {
    expect(bigKey({ episodes: BEAR, hasAired: true, nextEpisode: E5 })).toEqual(
      {
        disabled: false,
        episode: E5,
        label: 'Watched next episode',
        meta: 'S03E05 · Children',
        pending: false,
        still: '/e5.jpg',
      },
    );
  });

  it('moves on after a mark (E6 Napkins)', () => {
    const key = bigKey({
      episodes: BEAR,
      hasAired: true,
      nextEpisode: { episodeNumber: 6, seasonNumber: 3 },
    });
    expect(key.meta).toBe('S03E06 · Napkins');
    expect(key.still).toBe('/e6.jpg');
  });

  it('keeps the code alone and an empty still slot when the page has no data for it', () => {
    const key = bigKey({
      episodes: [],
      hasAired: true,
      nextEpisode: { episodeNumber: 1, seasonNumber: 4 },
    });
    expect(key.meta).toBe('S04E01');
    expect(key.still).toBeNull();
    const noStill = bigKey({
      episodes: BEAR,
      hasAired: true,
      nextEpisode: { episodeNumber: 7, seasonNumber: 3 },
    });
    expect(noStill.still).toBeNull();
    expect(noStill.meta).toBe('S03E07 · Legacy');
  });

  it('names the episode it is marking while pending, even after the store moved on', () => {
    const key = bigKey({
      episodes: BEAR,
      hasAired: true,
      // the optimistic store already says E6 is next
      nextEpisode: { episodeNumber: 6, seasonNumber: 3 },
      pending: E5,
    });
    expect(key).toMatchObject({
      label: 'Marking S03E05…',
      meta: 'S03E05 · Children',
      pending: true,
      still: '/e5.jpg',
    });
  });

  it('is disabled with its reason when the show is caught up and nothing is dated (Severance)', () => {
    expect(
      bigKey({
        episodes: [],
        hasAired: true,
        nextEpisode: null,
        nextToAir: { airDate: null, episodeNumber: 1, seasonNumber: 3 },
      }),
    ).toEqual({
      disabled: true,
      episode: null,
      label: 'Watched next episode',
      meta: 'All caught up · Season 3 has no date yet',
      pending: false,
      still: null,
    });
  });

  it('says when a renewed show is probably back, under All caught up, with how sure (The White Lotus)', () => {
    const key = bigKey({
      episodes: [],
      hasAired: true,
      nextEpisode: null,
      nextSeason: WHITE_LOTUS,
    });
    expect(key).toMatchObject({
      disabled: true,
      estimate: WHITE_LOTUS,
      meta: 'All caught up',
    });
    // TMDB lists S03 without a date: the estimate says more than “no date yet”
    expect(
      bigKey({
        episodes: [],
        hasAired: true,
        nextEpisode: null,
        nextSeason: WHITE_LOTUS,
        nextToAir: { airDate: null, episodeNumber: 1, seasonNumber: 4 },
      }),
    ).toMatchObject({ estimate: WHITE_LOTUS, meta: 'All caught up' });
  });

  it('keeps the next season to itself once there is an episode to mark', () => {
    expect(
      bigKey({
        episodes: BEAR,
        hasAired: true,
        nextEpisode: E5,
        nextSeason: WHITE_LOTUS,
      }),
    ).not.toHaveProperty('estimate');
  });

  it('says Finished, not All caught up, once the viewer finished a show that is over', () => {
    const key = bigKey({
      episodes: [],
      finished: true,
      hasAired: true,
      nextEpisode: null,
    });
    expect(key).toMatchObject({ disabled: true, meta: 'Finished' });
  });

  it('says when the next one airs if it has a date', () => {
    const key = bigKey({
      episodes: [],
      hasAired: true,
      nextEpisode: null,
      nextToAir: { airDate: '2027-07-02', episodeNumber: 6, seasonNumber: 3 },
    });
    expect(key.meta).toBe('All caught up · S03E06 airs Jul 2, 2027');
  });

  it('is plainly caught up for an ended show', () => {
    expect(
      bigKey({ episodes: [], hasAired: true, nextEpisode: null }).meta,
    ).toBe('All caught up');
  });

  it('is disabled before anything has aired (production hid the item)', () => {
    const key = bigKey({
      episodes: [],
      hasAired: false,
      nextEpisode: { episodeNumber: 1, seasonNumber: 1 },
      nextToAir: { airDate: '2027-03-03', episodeNumber: 1, seasonNumber: 1 },
    });
    expect(key.disabled).toBe(true);
    expect(key.meta).toBe('Not aired yet · S01E01 airs Mar 3, 2027');
  });
});

describe('bigKey before the show is seeded (a tile)', () => {
  it('waits, signed in, until it can name the episode it marks', () => {
    expect(
      bigKey({
        episodes: [],
        hasAired: true,
        nextEpisode: undefined,
        resolving: true,
      }),
    ).toMatchObject({ disabled: true, episode: null, pending: true });
  });

  it('stays pressable signed out: a press asks to sign in', () => {
    expect(
      bigKey({ episodes: BEAR, hasAired: true, nextEpisode: undefined }),
    ).toEqual({
      disabled: false,
      episode: null,
      label: 'Watched next episode',
      meta: '',
      pending: false,
      still: null,
    });
  });

  it('says it is marking while the server answers', () => {
    expect(
      bigKey({
        episodes: BEAR,
        hasAired: true,
        nextEpisode: undefined,
        pending: 'next',
      }),
    ).toMatchObject({ label: 'Marking…', pending: true });
  });
});

describe('smallKeys', () => {
  it('show page: E, F, W with production wording, the toggles unlatched by default', () => {
    expect(smallKeys('show', null)).toEqual([
      { id: 'history', label: 'Edit watch history', shortcut: 'E' },
      {
        checked: false,
        id: 'favorites',
        label: 'Add to favourites',
        shortcut: 'F',
      },
      {
        checked: false,
        id: 'watchlist',
        label: 'Add to watchlist',
        shortcut: 'W',
      },
    ]);
  });

  it('latches and flips the label when on (F latched)', () => {
    const [, favorites, watchlist] = smallKeys('show', {
      isFavorited: true,
      isWatchlisted: true,
    });
    expect(favorites).toMatchObject({
      checked: true,
      label: 'Remove from favourites',
    });
    expect(watchlist).toMatchObject({
      checked: true,
      label: 'Remove from watchlist',
    });
  });

  it('in progress tile: E alone (Stopped is its own section, Q)', () => {
    expect(smallKeys('tile', null)).toEqual([
      { id: 'history', label: 'Edit watch history', shortcut: 'E' },
    ]);
  });
});

describe('stopKey: Q, Stopped watching', () => {
  const DEC = Date.UTC(2026, 11, 3);
  const ready = {
    finished: false,
    keep: 'S02E03',
    nextEpisode: { episodeNumber: 4, seasonNumber: 2 },
    pending: false,
    place: null,
    state: 'ready',
    stopped: false,
  } as const;

  it('offers the stop and says the place it keeps', () => {
    expect(stopKey(ready)).toEqual({
      disabled: false,
      label: 'Stopped watching',
      latched: false,
      meta: 'Keeps your place at S02E03',
    });
  });

  it('latched: Watching again, with where and when it stopped', () => {
    expect(
      stopKey({
        ...ready,
        place: { at: DEC, code: 'S02E03' },
        stopped: true,
      }),
    ).toEqual({
      disabled: false,
      label: 'Watching again',
      latched: true,
      // the place unbroken: a half-width key wraps after "Stopped at"
      meta: 'Stopped at S02E03\u00a0·\u00a0Dec\u00a02026',
    });
  });

  it('a snoozed series may still stop: the stop replaces the snooze', () => {
    expect(stopKey({ ...ready, snoozedUntil: Date.UTC(2027, 2, 4) })).toEqual({
      disabled: false,
      label: 'Stopped watching',
      latched: false,
      meta: 'Keeps your place at S02E03',
    });
  });

  it('says Saving… while the write is on its way', () => {
    expect(stopKey({ ...ready, pending: true })).toMatchObject({
      label: 'Stopped watching',
      meta: 'Saving…',
    });
  });

  it('caught up on a returning show: not going on with the next season', () => {
    expect(stopKey({ ...ready, keep: 'S02E10', nextEpisode: null })).toEqual({
      disabled: false,
      label: 'Stopped watching',
      latched: false,
      meta: 'Not continuing after S02',
    });
  });

  it('is off, with its reason, before anything is watched, or with nothing left', () => {
    expect(stopKey({ ...ready, keep: null })).toEqual({
      disabled: true,
      label: 'Stopped watching',
      latched: false,
      meta: 'Nothing watched yet',
    });
    expect(
      stopKey({ ...ready, finished: true, keep: 'S05E10', nextEpisode: null }),
    ).toMatchObject({ disabled: true, meta: 'Finished: nothing left to stop' });
  });

  it('keeps its slot while the prefs load, and says so quietly when they fail', () => {
    expect(stopKey({ ...ready, state: 'loading' })).toEqual({
      disabled: true,
      label: 'Stopped watching',
      latched: false,
      meta: 'Checking…',
    });
    expect(stopKey({ ...ready, state: 'unavailable' })).toMatchObject({
      disabled: true,
      meta: 'Your progress didn’t load',
    });
  });
});

describe('snoozeKey: S, Snooze', () => {
  // Dec 5, 2026: a snooze from today is back 90 days on, Mar 5;
  // BACK is another day (Mar 4) for a series that is already snoozed
  const NOW = Date.UTC(2026, 11, 5, 12);
  const BACK = Date.UTC(2027, 2, 4);
  const ready = {
    finished: false,
    keep: 'S02E03',
    nextEpisode: { episodeNumber: 4, seasonNumber: 2 },
    now: NOW,
    pending: false,
    place: null,
    state: 'ready',
    stopped: false,
  } as const;

  it('offers the snooze with the day it is back', () => {
    expect(snoozeKey(ready)).toEqual({
      disabled: false,
      label: 'Snooze',
      latched: false,
      meta: 'Back Mar 5',
    });
  });

  it('snoozed: latched Back to watching, with the day it is back', () => {
    expect(snoozeKey({ ...ready, snoozedUntil: BACK })).toEqual({
      disabled: false,
      label: 'Back to watching',
      latched: true,
      meta: 'Back Mar 4',
    });
  });

  it('says Saving… while its write is on its way', () => {
    expect(snoozeKey({ ...ready, pending: true })).toEqual({
      disabled: false,
      label: 'Snooze',
      latched: false,
      meta: 'Saving…',
    });
    expect(
      snoozeKey({ ...ready, pending: true, snoozedUntil: BACK }),
    ).toMatchObject({
      label: 'Back to watching',
      latched: true,
      meta: 'Saving…',
    });
  });

  it('is off while the series is stopped, as B is', () => {
    expect(
      snoozeKey({
        ...ready,
        place: { at: BACK, code: 'S02E03' },
        stopped: true,
      }),
    ).toEqual({
      disabled: true,
      label: 'Snooze',
      latched: false,
      meta: 'You stopped this series',
    });
  });

  it('only a series in progress snoozes: off before anything is watched, or with nothing left', () => {
    expect(snoozeKey({ ...ready, keep: null })).toEqual({
      disabled: true,
      label: 'Snooze',
      latched: false,
      meta: 'Nothing watched yet',
    });
    expect(
      snoozeKey({ ...ready, keep: 'S02E10', nextEpisode: null }),
    ).toMatchObject({ disabled: true, meta: 'All caught up' });
    expect(
      snoozeKey({
        ...ready,
        finished: true,
        keep: 'S05E10',
        nextEpisode: null,
      }),
    ).toMatchObject({
      disabled: true,
      meta: 'Finished: nothing left to snooze',
    });
  });

  it('a snoozed series can always come back, whatever is left', () => {
    expect(
      snoozeKey({ ...ready, nextEpisode: null, snoozedUntil: BACK }),
    ).toMatchObject({ disabled: false, label: 'Back to watching' });
  });

  it('keeps its slot while the prefs load, and says so quietly when they fail', () => {
    expect(snoozeKey({ ...ready, state: 'loading' })).toEqual({
      disabled: true,
      label: 'Snooze',
      latched: false,
      meta: 'Checking…',
    });
    expect(snoozeKey({ ...ready, state: 'unavailable' })).toMatchObject({
      disabled: true,
      meta: 'Your progress didn’t load',
    });
  });
});

describe('waitKey and Stopped', () => {
  it('is off while the show is stopped: a stopped show waits for nothing', () => {
    expect(
      waitKey({
        binge: { count: 10, date: '2026-12-18', season: 4 },
        pending: false,
        state: 'ready',
        stopped: true,
        waiting: null,
      }),
    ).toEqual({
      checked: false,
      disabled: true,
      label: 'Wait for the full season',
      meta: 'You stopped this series',
    });
  });
});

describe('waitKey: B, Wait for the full season', () => {
  const BINGE = { count: 10, date: '2026-12-18', season: 4 };
  const WAIT = { at: 1, season: 4, until: '2026-12-18' };

  it('offers the wait with the day all of it is out', () => {
    expect(
      waitKey({ binge: BINGE, pending: false, state: 'ready', waiting: null }),
    ).toEqual({
      checked: false,
      disabled: false,
      label: 'Wait for the full season',
      meta: 'All 10 out Fri Dec 18',
    });
  });

  it('latched: the label flips and says when it is back', () => {
    expect(
      waitKey({ binge: BINGE, pending: false, state: 'ready', waiting: WAIT }),
    ).toMatchObject({
      checked: true,
      label: 'Waiting for the full season',
      meta: 'Back in Up next Fri Dec 18',
    });
  });

  it('says where the day moved from when TMDB moved it', () => {
    const moved = { ...BINGE, date: '2026-12-25' };
    expect(
      waitKey({ binge: moved, pending: false, state: 'ready', waiting: WAIT })
        .meta,
    ).toBe('Back Fri Dec 25 · moved from Dec 18');
  });

  it('an end not dated yet', () => {
    const undated = { ...BINGE, date: null };
    expect(
      waitKey({ binge: undated, pending: false, state: 'ready', waiting: null })
        .meta,
    ).toBe('All out: no date yet · back when the last one airs');
    expect(
      waitKey({
        binge: undated,
        pending: false,
        state: 'ready',
        waiting: { ...WAIT, until: null },
      }).meta,
    ).toBe('Back in Up next when the last one airs');
  });

  it('checking while the binge day loads; quiet when the prefs didn’t load', () => {
    expect(
      waitKey({
        binge: undefined,
        pending: false,
        state: 'ready',
        waiting: null,
      }),
    ).toEqual({
      checked: false,
      disabled: true,
      label: 'Wait for the full season',
      meta: 'Checking…',
    });
    expect(
      waitKey({
        binge: BINGE,
        pending: false,
        state: 'unavailable',
        waiting: null,
      }),
    ).toMatchObject({ disabled: true, meta: 'Your progress didn’t load' });
  });

  it('pending, checking and signed out', () => {
    expect(
      waitKey({ binge: BINGE, pending: true, state: 'ready', waiting: null }),
    ).toMatchObject({ disabled: false, meta: 'Saving…' });
    expect(
      waitKey({
        binge: BINGE,
        pending: false,
        state: 'loading',
        waiting: null,
      }),
    ).toMatchObject({ disabled: true, meta: 'Checking…' });
    expect(
      waitKey({
        binge: BINGE,
        pending: false,
        state: 'signed-out',
        waiting: null,
      }),
    ).toMatchObject({
      checked: false,
      disabled: false,
      meta: 'All 10 out Fri Dec 18 · sign in to wait',
    });
  });
});
