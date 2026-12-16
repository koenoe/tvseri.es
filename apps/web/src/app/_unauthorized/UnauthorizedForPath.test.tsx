// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SIGN_IN_STILLS } from '@/components/ui/error/signInStills';

import UnauthorizedForPath from './UnauthorizedForPath';

let pathname = '/settings/import';

vi.mock('next/navigation', () => ({
  usePathname: () => pathname,
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('@/lib/marking/hooks', () => ({ useRecheckViewer: () => undefined }));

const creditOnPage = () =>
  SIGN_IN_STILLS.find((still) => screen.queryByText(still.credit))?.id;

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

  it('draws one of the sign-in scenes', () => {
    render(<UnauthorizedForPath />);
    expect(creditOnPage()).toBe(SIGN_IN_STILLS[0]?.id);
  });

  // The same draw from `Math.random` must still give another scene
  it('never draws the same scene twice in a row', () => {
    render(<UnauthorizedForPath />);
    const first = creditOnPage();
    cleanup();

    pathname = '/welcome';
    render(<UnauthorizedForPath />);
    const second = creditOnPage();

    expect(first).toBeDefined();
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
  });

  it('still draws a scene where the tab’s storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<UnauthorizedForPath />);
    expect(creditOnPage()).toBeDefined();
  });

  it('on a profile, rotates the scene behind the profile’s words', () => {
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
    expect(creditOnPage()).toBeDefined();
    vi.unstubAllGlobals();
  });
});
