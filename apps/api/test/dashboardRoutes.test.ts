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

  it('lets the dashboard’s admin token past the guard', async () => {
    seedUser({ role: 'admin' });
    const response = await request(path, {
      admin: true,
      apiKey: null,
      as: USER_ID,
      client: 'dashboard',
      method,
    });
    expect([401, 403]).not.toContain(response.status);
  });
});

it('keeps an admin’s website token working on admin routes called with the key', async () => {
  seedUser({ role: 'admin' });
  const response = await request('/metrics/api/summary', {
    admin: true,
    as: USER_ID,
  });
  expect([401, 403]).not.toContain(response.status);
});
