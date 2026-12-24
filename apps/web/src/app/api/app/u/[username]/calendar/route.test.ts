import { describe, expect, it } from 'vitest';

import { appRequest, paramsOf } from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';
import '../../../_lib/testing/stubbedDoor';

const { GET } = await import('./route');

describe('GET /api/app/u/[username]/calendar', () => {
  it('returns the owner calendar with days and noDateYet', async () => {
    const res = await GET(
      appRequest('/u/alex/calendar'),
      paramsOf({ username: 'alex' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isOwner).toBe(true);
    await expectContract('profile-calendar', 'owner', body);
  });

  it('strips onWatchlist for visitors', async () => {
    const res = await GET(
      appRequest('/u/juno/calendar'),
      paramsOf({ username: 'juno' }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isOwner).toBe(false);
    expect(
      body.shows.every((s: { onWatchlist: boolean }) => !s.onWatchlist),
    ).toBe(true);
    await expectContract('profile-calendar', 'visitor', body);
  });

  it('requires sign-in and 404s unknown user', async () => {
    expect(
      (
        await GET(
          appRequest('/u/alex/calendar', { viewer: null }),
          paramsOf({ username: 'alex' }),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await GET(
          appRequest('/u/unknown-person/calendar'),
          paramsOf({ username: 'unknown-person' }),
        )
      ).status,
    ).toBe(404);
  });
});
