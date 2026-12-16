// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SIGN_IN_STILLS } from '@/components/ui/error/signInStills';

import UnauthorizedForPath from './UnauthorizedForPath';

let pathname = '/settings/import';

vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/lib/marking/hooks', () => ({ useRecheckViewer: () => undefined }));

/** The scenes load after hydration: waits for one to land */
const creditOnPage = () =>
  waitFor(() => {
    const id = SIGN_IN_STILLS.find((still) =>
      screen.queryByText(still.credit),
    )?.id;
    expect(id).toBeDefined();
    return id;
  });

describe('UnauthorizedForPath', () => {
  beforeEach(() => {
    pathname = '/settings/import';
    window.sessionStorage.clear();
    vi.spyOn(Math, 'random').mockReturnValue(0);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('says what signing in opens at this URL', () => {
    render(<UnauthorizedForPath />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Sign in to import your watch history.',
      }),
    ).toBeTruthy();
  });

  it('draws one of the sign-in scenes', async () => {
    render(<UnauthorizedForPath />);
    expect(await creditOnPage()).toBe(SIGN_IN_STILLS[0]?.id);
  });

  // The same draw from `Math.random` must still give another scene
  it('never draws the same scene twice in a row', async () => {
    render(<UnauthorizedForPath />);
    const first = await creditOnPage();
    cleanup();

    pathname = '/welcome';
    render(<UnauthorizedForPath />);
    const second = await creditOnPage();

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
  });

  it('still draws a scene where the tab’s storage is blocked', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<UnauthorizedForPath />);
    expect(await creditOnPage()).toBeDefined();
  });

  it('on a profile, rotates the scene behind the profile’s words', async () => {
    pathname = '/u/maria';
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => undefined)),
    );
    render(<UnauthorizedForPath />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Sign in to see @maria’s profile.',
      }),
    ).toBeTruthy();
    expect(await creditOnPage()).toBeDefined();
    vi.unstubAllGlobals();
  });
});
