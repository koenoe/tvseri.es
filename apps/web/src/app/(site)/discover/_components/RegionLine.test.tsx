// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { REGION_HINT_KEY } from '@/lib/region/regionHint';

/** A fresh module graph, as a new document loads it: nothing asked yet */
async function freshRegionLine() {
  vi.resetModules();
  const { default: RegionLine } = await import('./RegionLine');
  return RegionLine;
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('RegionLine', () => {
  it('draws the line once /api/region answers', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ region: 'GB' })),
    );
    const RegionLine = await freshRegionLine();

    const { container } = await act(async () => render(<RegionLine />));

    expect(container.textContent).toContain('Streaming in the United Kingdom');
  });

  it.each([
    [
      "a bot challenge's HTML page",
      () =>
        new Response('<!doctype html><title>Challenge</title>', {
          headers: { 'Content-Type': 'text/html' },
          status: 429,
        }),
    ],
    [
      'a server error',
      () => Response.json({ error: 'unavailable' }, { status: 503 }),
    ],
    ['an answer without a region', () => Response.json({})],
  ])(
    'ends the placeholder on %s: no line rather than a wrong one',
    async (_, answer) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => answer()),
      );
      const RegionLine = await freshRegionLine();

      const { container } = await act(async () => render(<RegionLine />));

      expect(container.innerHTML).toBe('');
      expect(window.localStorage.getItem(REGION_HINT_KEY)).toBeNull();
    },
  );

  it('ends the placeholder when the request fails (offline)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    const RegionLine = await freshRegionLine();

    const { container } = await act(async () => render(<RegionLine />));

    expect(container.innerHTML).toBe('');
  });

  it('keeps the placeholder while the answer is on its way', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    const RegionLine = await freshRegionLine();

    const { container } = await act(async () => render(<RegionLine />));

    expect(container.innerHTML).not.toBe('');
    expect(container.textContent).not.toContain('Streaming in');
  });
});
