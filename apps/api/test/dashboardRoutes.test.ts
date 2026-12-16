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

describe.each([
  '/metrics/web-vitals/routes',
  '/metrics/web-vitals/countries',
  '/metrics/api/endpoints',
])('%s limit', (path) => {
  const get = (limit: string) => {
    seedUser({ role: 'admin' });
    return request(`${path}?days=7&limit=${limit}`, {
      admin: true,
      as: USER_ID,
    });
  };

  it.each(['abc', '-1', '0', '1.5', ''])('refuses %j', async (limit) => {
    expect((await get(limit)).status).toBe(400);
  });

  it('takes a whole number from 1', async () => {
    expect((await get('5')).status).not.toBe(400);
  });
});
