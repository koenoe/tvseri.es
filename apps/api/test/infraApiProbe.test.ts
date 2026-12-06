import { describe, expect, it, vi } from 'vitest';

import { waitForApiKey } from '../../../infra/apiProbe';

/**
 * The web deploy's wait for the API (infra/web.ts): asynchronous, so the
 * deploy program keeps creating the new stage's API while it waits
 */

const answers = (...statuses: ReadonlyArray<number | Error>) => {
  const queue = [...statuses];
  return vi.fn(async (_url: string, _init?: RequestInit) => {
    const next = queue.shift() ?? 401;
    if (next instanceof Error) {
      throw next;
    }
    return new Response(null, { status: next });
  });
};

const sleep = vi.fn(async (_ms: number) => {});
const log = vi.fn();

describe('waitForApiKey', () => {
  it('asks with the key until the API answers its 404 for an unknown username', async () => {
    const fetch = answers(401, new Error('ECONNREFUSED'), 403, 404);
    await waitForApiKey({
      apiKey: 'k',
      apiUrl: 'https://api.example.com',
      fetch,
      log,
      sleep,
    });

    expect(fetch).toHaveBeenCalledTimes(4);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('https://api.example.com/user/by-username/deploy-probe');
    expect(new Headers(init?.headers).get('x-api-key')).toBe('k');
    expect(sleep).toHaveBeenCalledWith(5000);
    expect(log).toHaveBeenCalledWith(
      '|  Waiting for the API to accept the key...',
    );
  });

  it('gives up after 5 minutes (60 tries), naming the last answer', async () => {
    const fetch = answers();
    await expect(
      waitForApiKey({
        apiKey: 'k',
        apiUrl: 'https://api.example.com',
        fetch,
        log,
        sleep,
      }),
    ).rejects.toThrow('API not accepting the key after 5 minutes (last: 401)');
    expect(fetch).toHaveBeenCalledTimes(60);
  });

  it('lets the deploy program run other work while it waits', async () => {
    let ticks = 0;
    const fetch = vi.fn(async () => {
      ticks++;
      return new Response(null, { status: ticks < 3 ? 401 : 404 });
    });
    const realSleep = (ms: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, ms / 5000));
    let other = false;
    setTimeout(() => {
      other = true;
    }, 0);
    await waitForApiKey({
      apiKey: 'k',
      apiUrl: 'https://api.example.com',
      fetch,
      log,
      sleep: realSleep,
    });
    // The event loop ran other work while the probe waited
    expect(other).toBe(true);
  });
});
