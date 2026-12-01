import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { readAs } from './readAs';

const Schema = v.object({ ids: v.array(v.number()) });

const answer = (body: string, status = 200) =>
  Promise.resolve(new Response(body, { status }));

describe('readAs', () => {
  it('is the JSON answer, checked against the schema', async () => {
    await expect(readAs(answer('{"ids":[1,2]}'), Schema)).resolves.toEqual({
      ids: [1, 2],
    });
  });

  it('is null for an answer off the schema, or not JSON at all', async () => {
    await expect(readAs(answer('{"ids":"1"}'), Schema)).resolves.toBeNull();
    await expect(
      readAs(answer('<html>a challenge page</html>'), Schema),
    ).resolves.toBeNull();
  });

  it('is null for a failed answer, or no answer (offline)', async () => {
    await expect(
      readAs(answer('{"ids":[1]}', 500), Schema),
    ).resolves.toBeNull();
    await expect(
      readAs(Promise.reject(new TypeError('offline')), Schema),
    ).resolves.toBeNull();
  });
});
