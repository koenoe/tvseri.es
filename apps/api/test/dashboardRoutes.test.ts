import { describe, expect, it } from 'vitest';

import { request } from './request';
import { seedUser, USER_ID } from './seed';

/**
 * The dashboard's routes skip the API key on a Bearer token alone
 * (`DASHBOARD_ROUTES`), so there the token must be the dashboard's: an
 * admin's website or iOS token is refused. With the key (the web's own
 * calls) an admin's website token still works.
 */

const ROUTES = [
  ['GET', '/metrics/api/summary'],
  ['GET', '/metrics/web-vitals/summary'],
  ['PUT', '/admin/config'],
] as const;

describe.each(ROUTES)('%s %s without the API key', (method, path) => {
  it.each(['website', 'ios'])('refuses an admin’s %s token', async (client) => {
    seedUser({ role: 'admin' });
    const response = await request(path, {
      admin: true,
      apiKey: null,
      as: USER_ID,
      client,
      method,
    });
    expect(response.status).toBe(403);
  });
});

describe('the dashboard’s admin token without the API key', () => {
  const dashboard = (method: string, path: string) => {
    seedUser({ role: 'admin' });
    return request(path, {
      admin: true,
      apiKey: null,
      as: USER_ID,
      client: 'dashboard',
      method,
    });
  };

  // The metrics reads use their own DynamoDB client, which the test double
  // doesn't stand in for: only the guard's answer is checked here
  it('gets a metrics read past the key and admin guard', async () => {
    const response = await dashboard('GET', '/metrics/api?days=7');
    expect([401, 403]).not.toContain(response.status);
  });

  // The edge and the key gate let it in and the admin guard passes it; the
  // config record's writer isn't built yet, so the route answers 404
  it('gets PUT /admin/config past the key and admin guard to a route not built yet (404)', async () => {
    const response = await dashboard('PUT', '/admin/config');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      message: 'Not Found',
      status: 404,
    });
  });
});

it('gets an admin’s website sign-in past the guard on an admin route called with the key', async () => {
  seedUser({ role: 'admin' });
  const response = await request('/metrics/api?days=7', {
    admin: true,
    as: USER_ID,
  });
  // Past the guard (the read's own store isn't in the test double)
  expect([401, 403]).not.toContain(response.status);
});
