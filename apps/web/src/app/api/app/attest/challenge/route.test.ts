import { describe, expect, it, vi } from 'vitest';
import {
  attestPost,
  ENFORCING,
  useAttestApi,
} from '../../_lib/testing/attestCall';
import { expectContract } from '../../_lib/testing/contract';

vi.mock('../../_lib/appConfig', () => ({
  readAppConfig: async () => ENFORCING,
}));

const { POST } = await import('./route');

describe('POST /api/app/attest/challenge', () => {
  it('answers a new challenge each time, with no app token and nothing kept, and asks the API nothing', async () => {
    const calls = useAttestApi();
    const first = await POST(attestPost('/attest/challenge', {}), undefined);
    const second = await POST(attestPost('/attest/challenge', {}), undefined);
    expect(first.status).toBe(200);
    expect(first.headers.get('cache-control')).toBe('private, no-store');
    const { challenge } = (await first.json()) as { challenge: string };
    expect(challenge).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(((await second.json()) as { challenge: string }).challenge).not.toBe(
      challenge,
    );
    expect(calls).toEqual([]);
    await expectContract('attest-challenge', 'challenge', {
      challenge: 'header.claims.signature',
    });
  });
});
