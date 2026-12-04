import { describe, expect, it } from 'vitest';

import { crewWork } from './crewWork';

describe('crewWork', () => {
  it('writes the work as sentences', () => {
    expect(crewWork([{ episodeCount: 2, job: 'Director' }], ['Director'])).toBe(
      'Directed 2 episodes',
    );
    expect(
      crewWork(
        [
          { episodeCount: 0, job: 'Creator' },
          { episodeCount: 2, job: 'Writer' },
          { episodeCount: 9, job: 'Executive Producer' },
        ],
        ['Creator', 'Writer', 'Executive Producer'],
      ),
    ).toBe('Created, wrote 2 episodes');
    expect(crewWork([{ episodeCount: 0, job: 'Creator' }], ['Creator'])).toBe(
      'Created',
    );
  });

  it('keeps the titles for a producer only', () => {
    expect(
      crewWork(
        [{ episodeCount: 0, job: 'Executive Producer' }],
        ['Executive Producer'],
      ),
    ).toBe('Executive producer');
    expect(crewWork(undefined, ['Director'])).toBe('Director');
  });
});
