import { describe, expect, it } from 'vitest';

import { db } from './db';
import { failCacheReads } from './failCacheReads';
import { request } from './request';
import { seedUser, USER_ID } from './seed';

const today = new Date().toISOString().slice(0, 10);

// Every shared Cache-table read goes through readThrough, where a
// cache failure is a miss: the answer is built as if nothing was cached.
describe('a failing Cache table never fails a shared answer', () => {
  it.each([
    ['premieres', '/premieres'],
    ['one season in stills', `/home/stills?date=${today}`],
    ['what’s on', `/home/whats-on?date=${today}`],
    ['new this week', `/home/new-this-week?date=${today}`],
  ])('%s', async (_, path) => {
    const expected = (await request(path)).status;
    db.reset();
    const spy = failCacheReads();

    const response = await request(path);

    expect(response.status).toBe(expected);
    expect(response.status).not.toBe(500);
    spy.mockRestore();
  });

  it('home picks', async () => {
    seedUser();
    const path = '/me/home/because-you-watched';
    const expected = (await request(path, { as: USER_ID })).status;
    const spy = failCacheReads();

    expect((await request(path, { as: USER_ID })).status).toBe(expected);
    spy.mockRestore();
  });
});
