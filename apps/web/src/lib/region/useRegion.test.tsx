// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WIDE } from '@/lib/media/breakpoints';
import useMediaQuery from '@/lib/media/useMediaQuery';

import { REGION_HINT_KEY, REGION_HINT_VERSION } from './regionHint';
import { useRegion } from './useRegion';

function Region({ name }: Readonly<{ name: string }>) {
  const region = useRegion();
  return <span data-testid={name}>{region ?? 'none'}</span>;
}

function Wide() {
  const wide = useMediaQuery(WIDE);
  return <span data-testid="wide">{wide ? 'wide' : 'narrow'}</span>;
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('useRegion', () => {
  it('asks for the region once, only when the wide query matches', async () => {
    let matches = false;
    let change = () => {};
    const added = vi.fn((_type: string, listener: () => void) => {
      change = listener;
    });
    const matchMedia = vi.fn((query: string) => ({
      addEventListener: added,
      get matches() {
        return matches;
      },
      media: query,
      removeEventListener: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    const fetch = vi.fn(async () => Response.json({ region: 'GB' }));
    vi.stubGlobal('fetch', fetch);

    render(
      <>
        <Region name="a" />
        <Region name="b" />
        <Wide />
      </>,
    );
    // a phone never asks
    expect(fetch).not.toHaveBeenCalled();

    matches = true;
    await act(async () => {
      change();
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('a').textContent).toBe('GB');
    expect(screen.getByTestId('b').textContent).toBe('GB');
    expect(screen.getByTestId('wide').textContent).toBe('wide');
  });
});

describe('useRegion and the stored hint (a new document each test)', () => {
  /** A fresh module, as a new document loads it: nothing asked or read yet */
  async function freshRegion() {
    vi.resetModules();
    const { useRegion: fresh } = await import('./useRegion');
    function FreshRegion() {
      return <span data-testid="region">{fresh() ?? 'none'}</span>;
    }
    return FreshRegion;
  }

  const wide = () =>
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        addEventListener: vi.fn(),
        matches: true,
        media: query,
        removeEventListener: vi.fn(),
      })),
    );

  it('draws a fresh stored region at once and asks nothing', async () => {
    wide();
    window.localStorage.setItem(
      REGION_HINT_KEY,
      JSON.stringify({
        r: 'NL',
        t: Date.now(),
        u: '',
        v: REGION_HINT_VERSION,
      }),
    );
    const fetch = vi.fn(async () => Response.json({ region: 'US' }));
    vi.stubGlobal('fetch', fetch);
    const FreshRegion = await freshRegion();

    await act(async () => {
      render(<FreshRegion />);
    });

    expect(screen.getByTestId('region').textContent).toBe('NL');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks once on a first visit and stores the answer for the next document', async () => {
    wide();
    const fetch = vi.fn(async () => Response.json({ region: 'US' }));
    vi.stubGlobal('fetch', fetch);
    const FreshRegion = await freshRegion();

    await act(async () => {
      render(<FreshRegion />);
    });

    expect(screen.getByTestId('region').textContent).toBe('US');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(
      JSON.parse(window.localStorage.getItem(REGION_HINT_KEY) ?? 'null'),
    ).toMatchObject({ r: 'US', u: '', v: REGION_HINT_VERSION });

    // the next document draws it from the hint and asks nothing
    const NextDocument = await freshRegion();
    await act(async () => {
      render(<NextDocument />);
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
