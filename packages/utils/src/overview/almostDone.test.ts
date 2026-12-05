import { describe, expect, it } from 'vitest';

import { buildAlmostDone } from './almostDone';
import { day, ep, facts, range, state, watched } from './fixtures';

describe('Almost done', () => {
  it('lists seasons that are fully aired with one or two episodes to go', () => {
    const one = state({
      watched: watched([...range(1, 1, 8), ...range(2, 1, 7)]),
    });
    const two = state({
      facts: facts({ id: 2 }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 6)]),
    });
    const far = state({ facts: facts({ id: 3 }) });

    const { closest, items } = buildAlmostDone([far, two, one]);

    expect(items.map((item) => [item.seriesId, item.toGo])).toEqual([
      [1, 1],
      [2, 2],
    ]);
    expect(items[0]).toMatchObject({ code: 'S02E08', timeLeftMinutes: 50 });
    expect(closest).toBeNull();
  });

  it('names the closest show when none is within two', () => {
    const far = state({
      watched: watched(range(1, 1, 8).concat(range(2, 1, 4))),
    });

    expect(buildAlmostDone([far])).toEqual({
      closest: { seriesId: 1, title: 'Show', toGo: 4 },
      items: [],
    });
  });

  it('never names a season still airing as the closest', () => {
    // Season 2 has 3 of its 8 episodes out: the finish isn't in sight yet
    const airing = state({
      facts: facts({ lastEpisodeToAir: ep(2, 3, day(-1)) }),
      watched: watched(range(1, 1, 8)),
    });

    expect(buildAlmostDone([airing])).toEqual({ closest: null, items: [] });
  });

  it('names the episodes left, wherever they sit in the season', () => {
    // E01 skipped, E02–E08 watched: 7 of 8, the one to go is the first
    const gap = state({
      watched: watched([...range(1, 1, 8), ...range(2, 2, 8)]),
    });

    expect(buildAlmostDone([gap]).items[0]).toMatchObject({
      code: 'S02E01',
      seasonTotal: 8,
      toGo: 1,
      unwatchedEpisodes: [1],
    });
  });

  it('does not count a season that is still airing', () => {
    const airing = state({
      facts: facts({
        lastEpisodeToAir: ep(2, 6, day(-1)),
        nextEpisodeToAir: ep(2, 7, day(6)),
      }),
      watched: watched([...range(1, 1, 8), ...range(2, 1, 5)]),
    });

    expect(buildAlmostDone([airing]).items).toEqual([]);
  });
});
