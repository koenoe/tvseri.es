import { describe, expect, it } from 'vitest';

import { onTmdb, requestedUrls } from '../../../test/fakeHttp';
import { searchForSync } from './search';

const searches = () =>
  requestedUrls().filter((url) => url.pathname === '/3/search/tv');

describe('searchForSync', () => {
  it('asks TMDB once for a title every member’s sync searches', async () => {
    onTmdb(
      '/search/tv',
      { results: [{ id: 1, name: 'Show One', poster_path: '/1.jpg' }] },
      { query: { query: 'show one' } },
    );
    const first = await searchForSync('show one');
    // Another member's run, on another instance: only the cache is shared
    const second = await searchForSync('show one');
    expect(searches()).toHaveLength(1);
    expect(second).toEqual(first);
    expect(first.map(({ id }) => id)).toEqual([1]);
  });

  it('keeps no empty answer: TMDB may know the title tomorrow', async () => {
    onTmdb('/search/tv', { results: [] }, { query: { query: 'nowhere' } });
    expect(await searchForSync('nowhere')).toEqual([]);
    expect(await searchForSync('nowhere')).toEqual([]);
    expect(searches()).toHaveLength(2);
  });

  it('keeps no failure: the page is read again later', async () => {
    onTmdb('/search/tv', {}, { query: { query: 'show one' }, status: 500 });
    await expect(searchForSync('show one')).rejects.toThrow();
    onTmdb(
      '/search/tv',
      { results: [{ id: 1, name: 'Show One', poster_path: '/1.jpg' }] },
      { query: { query: 'show one' } },
    );
    expect(await searchForSync('show one')).toHaveLength(1);
  });
});
