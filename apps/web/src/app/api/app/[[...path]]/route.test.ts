import { describe, expect, it } from 'vitest';

import { expectContract } from '../_lib/testing/contract';
import { DELETE, GET, HEAD, PATCH, POST, PUT } from './route';

describe('/api/app/* without a route', () => {
  // An app build that asks for a path this server doesn't have (yet) must
  // read the contract's 404, not the website's HTML not-found page
  it.each([
    ['GET', GET],
    ['HEAD', HEAD],
    ['POST', POST],
    ['PUT', PUT],
    ['PATCH', PATCH],
    ['DELETE', DELETE],
  ])('answers %s with the app’s 404, kept nowhere', async (_, handler) => {
    const res = handler();
    expect(res.status).toBe(404);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    await expectContract('error', 'not-found', await res.json());
  });
});
