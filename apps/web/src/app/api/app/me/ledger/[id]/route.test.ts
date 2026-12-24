import type { AppProfileLedger } from '@tvseri.es/schemas';
import { describe, expect, it } from 'vitest';

import {
  appRequest,
  changeApiAnswer,
  paramsOf,
} from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';
import '../../../_lib/testing/stubbedDoor';

const { GET } = await import('./route');

describe('GET /api/app/me/ledger/[id]', () => {
  it('returns the ledger holes for one show', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const id = String(SHOWS.midsomer.id);
    const res = await GET(appRequest(`/me/ledger/${id}`), paramsOf({ id }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.seriesId).toBe(SHOWS.midsomer.id);
    await expectContract('profile-ledger', 'show', body);
  });

  it('draws no watched line for a season that has not aired, and no row for one still to start', async () => {
    const { SHOWS } = await import(
      '../../../../../../../e2e/stub-api/fixtures/user-profile/shows.ts'
    );
    const id = SHOWS.midsomer.id;
    // the API counts 26 seasons; the series lists the 26th as unaired and a
    // 27th still to start
    changeApiAnswer(`/series/${id}`, (body) => ({
      ...(body as object),
      seasons: Array.from({ length: 27 }, (_, index) => ({
        hasAired: index < 25,
        numberOfEpisodes: 6,
        seasonNumber: index + 1,
      })),
    }));
    const res = await GET(
      appRequest(`/me/ledger/${id}`),
      paramsOf({ id: String(id) }),
    );
    const body: AppProfileLedger = await res.json();
    expect(body.seasonCount).toBe(26);
    expect(body.seasons).toHaveLength(26);
    expect(body.seasons[25]).toEqual({ episodeCount: 6, runs: [], season: 26 });
    expect(body.seasons[7]?.runs).toEqual([
      { from: 1, kind: 'watched', to: 4 },
      { from: 6, kind: 'watched', to: 6 },
    ]);
  });

  it('401s signed out and 404s unknown show', async () => {
    expect(
      (
        await GET(
          appRequest('/me/ledger/99999999'),
          paramsOf({ id: '99999999' }),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await GET(
          appRequest('/me/ledger/1', { viewer: null }),
          paramsOf({ id: '1' }),
        )
      ).status,
    ).toBe(401);
  });
});
