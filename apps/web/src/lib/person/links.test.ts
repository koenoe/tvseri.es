import { describe, expect, it } from 'vitest';

import { personLinks } from './links';

describe('personLinks', () => {
  it('keeps IMDb and the socials with a mark, never Wikidata', () => {
    expect(
      personLinks(
        [
          { id: 'nm1', type: 'imdb', url: 'https://www.imdb.com/name/nm1/' },
          { id: 'q1', type: 'wikidata', url: 'https://www.wikidata.org/q1' },
          { id: 'bc', type: 'x', url: 'https://x.com/bc' },
        ],
        'nm1',
        'Bryan Cranston',
      ),
    ).toEqual({
      imdb: 'https://www.imdb.com/name/nm1/',
      socials: [
        { kind: 'x', label: 'Bryan Cranston on X', url: 'https://x.com/bc' },
      ],
    });
  });

  it('leaves out a link that isn’t http(s)', () => {
    expect(
      personLinks(
        [{ id: 'bc', type: 'instagram', url: 'javascript:alert(1)' }],
        undefined,
        'Someone',
      ),
    ).toEqual({ imdb: null, socials: [] });
  });

  it('builds the IMDb page from the person’s id when the links have none', () => {
    expect(personLinks([], 'nm2', 'Someone').imdb).toBe(
      'https://www.imdb.com/name/nm2/',
    );
  });
});
