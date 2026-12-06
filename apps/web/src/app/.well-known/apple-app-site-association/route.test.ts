import { describe, expect, it } from 'vitest';

import { GET } from './route';

describe('the Apple app site association', () => {
  it('ties the iOS app to www: its https sign-in callback, and no links yet', async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=86400, s-maxage=86400, stale-while-revalidate=21600',
    );
    expect(await response.json()).toEqual({
      applinks: {
        details: [{ appIDs: ['DKH28E327P.es.tvseri.app'], components: [] }],
      },
      webcredentials: { apps: ['DKH28E327P.es.tvseri.app'] },
    });
  });
});
