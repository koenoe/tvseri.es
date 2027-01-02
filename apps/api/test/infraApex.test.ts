import { IOS_APP_ASSOCIATION } from '@tvseri.es/constants';
import { describe, expect, it } from 'vitest';

import { buildApexFunction } from '../../../infra/apexFunction';

type Answer = Readonly<{
  statusCode: number;
  headers: Record<string, { value: string }>;
  body?: { encoding: string; data: string };
}>;

/** The viewer-request function as CloudFront runs it: `handler(event)` */
const run = (uri: string): Answer => {
  const handler = new Function(
    `${buildApexFunction({ association: IOS_APP_ASSOCIATION, site: 'https://www.tvseri.es' })}\nreturn handler;`,
  )() as (event: unknown) => Answer;
  return handler({ request: { method: 'GET', uri } });
};

describe('the apex (tvseri.es) at the edge', () => {
  it('answers Apple’s association file itself: JSON, no redirect, the same as www’s', () => {
    const answer = run('/.well-known/apple-app-site-association');
    expect(answer.statusCode).toBe(200);
    expect(answer.headers['content-type']).toEqual({
      value: 'application/json',
    });
    expect(answer.headers['cache-control']?.value).toMatch(/^public, max-age=/);
    expect(answer.headers.location).toBeUndefined();
    expect(JSON.parse(answer.body?.data ?? '')).toEqual(IOS_APP_ASSOCIATION);
  });

  it('sends every other path to www, as before', () => {
    expect(run('/u/rae')).toEqual({
      headers: { location: { value: 'https://www.tvseri.es/u/rae' } },
      statusCode: 301,
      statusDescription: 'Moved Permanently',
    });
    expect(run('/.well-known/apple-app-site-association/x').statusCode).toBe(
      301,
    );
  });
});
