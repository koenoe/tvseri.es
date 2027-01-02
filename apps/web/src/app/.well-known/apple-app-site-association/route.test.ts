import { IOS_APP_ASSOCIATION } from '@tvseri.es/constants';
import { describe, expect, it } from 'vitest';

import { GET } from './route';

// Which links it gives the app: `contract/rules/app-links`
describe('the Apple app site association', () => {
  it('ties the iOS app to www, as JSON the CDN keeps', async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=86400, s-maxage=86400, stale-while-revalidate=21600',
    );
    const body = await response.json();
    expect(body).toEqual(IOS_APP_ASSOCIATION);
    expect(body).toMatchObject({
      applinks: { details: [{ appIDs: ['DKH28E327P.es.tvseri.app'] }] },
      webcredentials: { apps: ['DKH28E327P.es.tvseri.app'] },
    });
  });
});
