import { cacheControlHeader } from '@tvseri.es/constants';
import { describe, expect, it } from 'vitest';

import { expectContract } from '../../_lib/testing/contract';
import { GET } from './route';

describe('GET /api/app/content/scenes', () => {
  it('returns the build-time static scenes payload with ETag and contract coverage', async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('cache-control')).toBe(
      cacheControlHeader('short'),
    );
    expect(response.headers.get('etag')).toMatch(/^W\/"[A-Za-z0-9_-]+"$/);

    const body = await response.json();
    const scenes = body.signIn.scenes as ReadonlyArray<{
      body: string;
      id: string;
      title: string;
    }>;
    expect(scenes).toHaveLength(12);
    expect(new Set(scenes.map((s) => s.id)).size).toBe(12);
    expect(new Set(scenes.map((s) => s.title)).size).toBe(12);
    expect(new Set(scenes.map((s) => s.body)).size).toBe(12);

    await expectContract('scenes', 'default', body);
  });
});
