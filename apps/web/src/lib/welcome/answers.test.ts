import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  unstable_isUnrecognizedActionError: () => false,
}));

import { airedRegularEpisodes } from '@/lib/marking/progress';
import { flush, SERIES, setup } from '@/lib/marking/testing/commandsHarness';

import {
  applyAnswer,
  liveTileState,
  provisionalState,
  seasonsToOffer,
  writeFor,
} from './answers';

/** The Bear as the harness seeds it: S1 (4) and S3 (10) aired, nothing marked */
const fresh = () => setup({ skipped: [], watched: [] });

describe('writeFor', () => {
  it('Just started marks the first aired episode alone, undated', () => {
    const t = fresh();
    expect(writeFor({ kind: 'started' }, t.view())).toEqual({
      kind: 'markUpTo',
      ref: { episodeNumber: 1, seasonNumber: 1 },
    });
  });

  it('I’m up to… marks up to the episode tapped', () => {
    const ref = { episodeNumber: 6, seasonNumber: 3 };
    expect(writeFor({ kind: 'upTo', ref }, fresh().view())).toEqual({
      kind: 'markUpTo',
      ref,
    });
  });

  it('Seen it all is the Seen it mark', () => {
    expect(writeFor({ kind: 'seenAll' }, fresh().view())).toEqual({
      kind: 'markSeen',
    });
  });

  it('a season stop stops after that season’s last aired episode; the last season is all of it', () => {
    const view = fresh().view();
    expect(writeFor({ kind: 'season', seasonNumber: 1 }, view)).toEqual({
      kind: 'stopAt',
      ref: { episodeNumber: 4, seasonNumber: 1 },
    });
    expect(writeFor({ kind: 'season', seasonNumber: 3 }, view)).toEqual({
      kind: 'markSeen',
    });
  });

  it('Stopped part way… stops after the episode picked; at the last aired one it is all of it', () => {
    const ref = { episodeNumber: 2, seasonNumber: 1 };
    const view = fresh().view();
    expect(writeFor({ kind: 'stopAt', ref }, view)).toEqual({
      kind: 'stopAt',
      ref,
    });
    const last = airedRegularEpisodes(view).at(-1)!;
    expect(writeFor({ kind: 'stopAt', ref: last }, view)).toEqual({
      kind: 'markSeen',
    });
  });

  it('Remove unmarks what is watched, else takes it off the watchlist', () => {
    expect(writeFor({ kind: 'remove' }, setup().view())).toEqual({
      kind: 'unmarkScope',
    });
    expect(
      writeFor(
        { kind: 'remove' },
        setup({ skipped: [], watched: [], watchlisted: true }).view(),
      ),
    ).toEqual({ kind: 'watchlist' });
    expect(writeFor({ kind: 'remove' }, fresh().view())).toBeNull();
  });

  it('Watchlist adds it once', () => {
    expect(writeFor({ kind: 'watchlist' }, fresh().view())).toEqual({
      kind: 'watchlist',
    });
    expect(
      writeFor(
        { kind: 'watchlist' },
        setup({ skipped: [], watched: [], watchlisted: true }).view(),
      ),
    ).toBeNull();
  });
});

describe('seasonsToOffer', () => {
  it('lists every season with an aired episode, specials left out', () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 2, episodeCount: 2, seasonNumber: 0 },
        { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 },
        { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 2 },
        { airedEpisodeCount: 0, episodeCount: 8, seasonNumber: 3 },
      ],
      skipped: [],
      watched: [],
    });
    expect(seasonsToOffer(t.view())).toEqual([1, 2]);
  });
});

describe('a tile’s state: the server’s until this tab marks the series', () => {
  const watching = { kind: 'watching', label: 'Up to S03E05' } as const;

  it('keeps the server’s words for a series the tab hasn’t seeded', () => {
    expect(liveTileState(watching, undefined, null, SERIES)).toBe(watching);
    expect(liveTileState(null, undefined, null, SERIES)).toBeNull();
  });

  // Owner decision 16 Dec: what the tile settles to is what it showed
  it('words a stop as its provisional state did, and drops it again on Undo', async () => {
    const t = fresh();
    const ref = { episodeNumber: 4, seasonNumber: 1 };
    applyAnswer(t.commands, SERIES, 'The Bear', { kind: 'stopAt', ref });
    expect(liveTileState(null, t.view(), null, SERIES)).toEqual(
      provisionalState({ kind: 'season', seasonNumber: 1 }),
    );
    await flush();
    expect(liveTileState(null, t.view(), null, SERIES)).toEqual({
      kind: 'stopped',
      label: 'Stopped after S1',
    });
    t.toasts.at(-1)?.action?.onClick();
    await flush();
    expect(liveTileState(null, t.view(), null, SERIES)).toBeNull();
  });

  it('words what an answer just marked, and drops it again on Undo', async () => {
    const t = fresh();
    applyAnswer(t.commands, SERIES, 'The Bear', {
      kind: 'markUpTo',
      ref: { episodeNumber: 1, seasonNumber: 1 },
    });
    expect(liveTileState(null, t.view(), null, SERIES)).toEqual({
      kind: 'watching',
      label: 'Just started',
    });
    await flush();
    t.toasts.at(-1)?.action?.onClick();
    expect(liveTileState(null, t.view(), null, SERIES)).toBeNull();
  });

  it('a season stop reads as the season it stops after', () => {
    const t = setup({
      seasons: [
        { airedEpisodeCount: 4, episodeCount: 4, seasonNumber: 1 },
        { airedEpisodeCount: 8, episodeCount: 8, seasonNumber: 2 },
      ],
      skipped: [],
      watched: [],
    });
    applyAnswer(t.commands, SERIES, 'The Bear', {
      kind: 'markUpTo',
      ref: { episodeNumber: 4, seasonNumber: 1 },
    });
    expect(liveTileState(null, t.view(), null, SERIES)?.label).toBe('Up to S1');
    expect(t.toasts.at(-1)?.title).toBe('Marked up to S01E04');
    expect(t.toasts.at(-1)?.secondaryAction).toBeUndefined();
  });

  it('Seen it all reads Seen it all on an ended series', () => {
    const t = setup({ over: true, skipped: [], watched: [] });
    applyAnswer(t.commands, SERIES, 'The Bear', { kind: 'markSeen' });
    expect(liveTileState(null, t.view(), null, SERIES)).toEqual({
      kind: 'finished',
      label: 'Seen it all',
    });
  });
});

describe('provisionalState', () => {
  it('words every answer kind optimistically with canonical episode codes', () => {
    expect(provisionalState({ kind: 'started' })).toEqual({
      kind: 'watching',
      label: 'Just started',
    });
    expect(
      provisionalState({
        kind: 'upTo',
        ref: { episodeNumber: 5, seasonNumber: 2 },
      }),
    ).toEqual({
      kind: 'watching',
      label: 'Up to S02E05',
    });
    expect(provisionalState({ kind: 'season', seasonNumber: 3 })).toEqual({
      kind: 'stopped',
      label: 'Stopped after S3',
    });
    expect(
      provisionalState({
        kind: 'stopAt',
        ref: { episodeNumber: 5, seasonNumber: 1 },
      }),
    ).toEqual({ kind: 'stopped', label: 'Stopped after S01E05' });
    expect(provisionalState({ kind: 'seenAll' })).toEqual({
      kind: 'finished',
      label: 'Seen it all',
    });
    expect(provisionalState({ kind: 'watchlist' })).toEqual({
      kind: 'watchlist',
      label: 'Watchlist',
    });
    expect(provisionalState({ kind: 'remove' })).toBeNull();
  });

  it('words an answer as its settled marks will, so the tile never changes its words', () => {
    // up to the first episode is what Just started marks
    expect(
      provisionalState({
        kind: 'upTo',
        ref: { episodeNumber: 1, seasonNumber: 1 },
      }),
    ).toEqual({ kind: 'watching', label: 'Just started' });
  });
});
