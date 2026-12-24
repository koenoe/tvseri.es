import { describe, expect, it } from 'vitest';

import { appRequest, paramsOf } from '../../../_lib/testing/appCall';
import { expectContract } from '../../../_lib/testing/contract';
import '../../../_lib/testing/stubbedDoor';

const { GET } = await import('./route');

const get = (id: string) =>
  GET(
    appRequest(`/person/${id}/self-credits`, { viewer: null }),
    paramsOf({ id }),
  );

describe('GET /api/app/person/:id/self-credits', () => {
  it('answers "As himself", the folded talk and award shows, as Series rows', async () => {
    const res = await get('17419');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.rows).toHaveLength(46);
    expect(body.rows[0]).toMatchObject({
      id: expect.any(Number),
      name: expect.any(String),
    });
    await expectContract('person-self-credits', 'cranston', body);
  });

  it('is 404 for no person', async () => {
    expect((await get('999999')).status).toBe(404);
  });
});
