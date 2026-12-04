import { describe, expect, it } from 'vitest';

import {
  beforeTooLabel,
  bulkAlreadyMessage,
  bulkDoneMessage,
  bulkFailedMessage,
  codeRange,
  episodeLabel,
  episodeRun,
  markedMessage,
  markedToastTitle,
  offersReleaseDates,
  runMessage,
  shortCodeRange,
  unmarkedRunMessage,
} from './copy';

const ep = (seasonNumber: number, episodeNumber: number) => ({
  episodeNumber,
  seasonNumber,
});

describe('episode codes: one zero-padded format, in the page and in toasts', () => {
  it('names an episode by code, and title when known', () => {
    expect(episodeLabel(ep(3, 5))).toBe('S03E05');
    expect(episodeLabel(ep(2, 3), 'Sundae')).toBe('S02E03 Sundae');
  });

  it('ranges within and across seasons', () => {
    expect(codeRange([ep(3, 2), ep(3, 5)])).toBe('S03E02–S03E05');
    expect(codeRange([ep(2, 9), ep(3, 2)])).toBe('S02E09–S03E02');
    expect(codeRange([ep(3, 5)])).toBe('S03E05');
    expect(codeRange([])).toBe('');
  });
});

describe('toast copy', () => {
  it('names episodes and runs with the same codes', () => {
    expect(markedMessage({ what: 'S03E05', when: 'Just now' })).toBe(
      'Marked S03E05 · Just now',
    );
    expect(runMessage([ep(3, 6), ep(3, 9)])).toBe(
      'Marked S03E06–S03E09 · Just now',
    );
    expect(runMessage([ep(2, 9), ep(3, 1)])).toBe(
      'Marked S02E09–S03E01 · Just now',
    );
    expect(unmarkedRunMessage([ep(3, 2), ep(3, 4)])).toBe(
      'Unmarked S03E02–S03E04',
    );
  });

  it('bulk marks say how many skipped they included', () => {
    expect(
      markedMessage({
        bulk: true,
        skipped: 1,
        unmarked: [ep(3, 7), ep(3, 8)],
        what: 'up to S03E05',
        when: 'Just now',
      }),
    ).toBe(
      'Marked up to S03E05 · Just now · incl. 1 skipped · unmarked S03E07–S03E08',
    );
    // one episode never says it included a skip
    expect(
      markedMessage({ skipped: 1, what: 'S03E05', when: 'Just now' }),
    ).toBe('Marked S03E05 · Just now');
    expect(beforeTooLabel(1)).toBe('Mark the one before too');
    expect(beforeTooLabel(3)).toBe('Mark the 3 before too');
  });
});

describe('short codes inside one season', () => {
  it('zero-pads the episode number: "E06", "E06–E09"', () => {
    expect(shortCodeRange(6, 6)).toBe('E06');
    expect(shortCodeRange(6, 9)).toBe('E06–E09');
  });
});

describe('episodeRun: a run of episodes in one line (the E repeats)', () => {
  it('one season: "S02E03–E05", lowest to highest whatever the order', () => {
    expect(episodeRun([ep(2, 5), ep(2, 3), ep(2, 4)])).toBe('S02E03–E05');
    expect(episodeRun([ep(1, 2), ep(1, 9)])).toBe('S01E02–E09');
  });

  it('across seasons: both full codes', () => {
    expect(episodeRun([ep(2, 3), ep(1, 4)])).toBe('S01E04–S02E03');
  });

  it('one episode, or the same one twice, is one code; none is empty', () => {
    expect(episodeRun([ep(3, 5)])).toBe('S03E05');
    expect(episodeRun([ep(3, 5), ep(3, 5)])).toBe('S03E05');
    expect(episodeRun([])).toBe('');
  });
});

describe('bulk toast copy: what the Library’s bulk actions say', () => {
  it('says what was done to how many series', () => {
    expect(bulkDoneMessage('watchlist-remove', 4)).toBe(
      'Removed 4 series from your watchlist',
    );
    expect(bulkDoneMessage('watchlist-add', 1)).toBe(
      'Added 1 series to your watchlist',
    );
    expect(bulkDoneMessage('favourites-add', 2)).toBe(
      'Added 2 series to your favourites',
    );
    expect(bulkDoneMessage('favourites-remove', 3)).toBe(
      'Removed 3 series from your favourites',
    );
    expect(bulkDoneMessage('stop', 2)).toBe('Stopped 2 series');
    expect(bulkDoneMessage('unstop', 2)).toBe('2 series no longer stopped');
    expect(bulkDoneMessage('resume', 2)).toBe('Watching 2 series again');
  });

  it('says an add found them all on the list already, for adds only', () => {
    expect(bulkAlreadyMessage('favourites-add')).toBe(
      'Already in your favourites',
    );
    expect(bulkAlreadyMessage('watchlist-add')).toBe(
      'Already on your watchlist',
    );
    expect(bulkAlreadyMessage('stop')).toBeUndefined();
  });

  it('counts the series a bulk write failed for', () => {
    expect(bulkFailedMessage('watchlist-remove', 2)).toBe(
      '2 couldn’t be removed',
    );
    expect(bulkFailedMessage('resume', 1)).toBe(
      '1 couldn’t be set to watching again',
    );
    expect(bulkFailedMessage('unstop', 3)).toBe('3 couldn’t be put back');
    expect(bulkFailedMessage('stop', 1)).toBe('1 couldn’t be stopped');
  });
});

describe('mark toast copy: the title and the release-dates offer', () => {
  const base = {
    choice: { kind: 'now' },
    now: Date.UTC(2026, 11, 4, 12),
    skipped: [],
    timeZone: 'Europe/London',
  } as const;

  it('names one episode without the skipped count', () => {
    expect(
      markedToastTitle({
        ...base,
        refs: [ep(3, 5)],
        skipped: ['S03E05'],
        what: 'S03E05 Children',
      }),
    ).toBe('Marked S03E05 Children · Just now');
  });

  it('counts the skipped episodes a bulk mark took in, and what it unmarked', () => {
    expect(
      markedToastTitle({
        ...base,
        choice: { kind: 'unknown' },
        refs: [ep(3, 1), ep(3, 2), ep(3, 3)],
        skipped: ['S03E02', 'S04E01'],
        unmarked: [ep(3, 7), ep(3, 8)],
        what: 'Season 3',
      }),
    ).toBe(
      'Marked Season 3 · I don’t remember when · incl. 1 skipped · unmarked S03E07–S03E08',
    );
  });

  it('treats a one-episode scope named by more than a code as bulk', () => {
    expect(
      markedToastTitle({
        ...base,
        refs: [ep(1, 1)],
        skipped: ['S01E01'],
        what: 'Season 1',
      }),
    ).toBe('Marked Season 1 · Just now · incl. 1 skipped');
  });

  it('offers release dates only for several episodes marked Just now or without a day', () => {
    const two = [ep(1, 1), ep(1, 2)];
    expect(offersReleaseDates(two, { kind: 'now' })).toBe(true);
    expect(offersReleaseDates(two, { kind: 'unknown' })).toBe(true);
    expect(offersReleaseDates(two, { kind: 'yesterday' })).toBe(false);
    expect(offersReleaseDates([ep(1, 1)], { kind: 'now' })).toBe(false);
  });
});
