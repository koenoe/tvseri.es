import { describe, expect, it } from 'vitest';

import {
  accountGone,
  answerApiReads,
  appRequest,
  failApiReads,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';
import '../../_lib/testing/stubbedDoor';

const { GET } = await import('./route');

describe('GET /api/app/search/me', () => {
  it('returns the member for an @handle query', async () => {
    const res = await GET(appRequest('/search/me?q=%40juno'), undefined);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('private, no-cache');
    const body = await res.json();
    expect(Array.isArray(body.members)).toBe(true);
    await expectContract('search-me', 'handle', body);
  });

  it('requires a signed-in viewer', async () => {
    const res = await GET(
      appRequest('/search/me?q=bear', { viewer: null }),
      undefined,
    );
    expect(res.status).toBe(401);
  });

  it('passes AccountGone through instead of returning no members', async () => {
    answerApiReads(['/me/member'], accountGone);
    const res = await GET(appRequest('/search/me?q=%40juno'), undefined);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'AccountGone' });
  });

  it('fails with 502 when the member read fails instead of returning no members', async () => {
    failApiReads('/me/member');
    const res = await GET(appRequest('/search/me?q=%40juno'), undefined);
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'Failed' });
  });
});
