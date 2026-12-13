import { describe, expect, it } from 'vitest';

import { type MenuItem, menuModel } from './menuItems';

const labels = (items: ReadonlyArray<MenuItem>) =>
  items.map((item) => item.label);

const current = (model: ReturnType<typeof menuModel>) =>
  [...model.watch, ...(model.you?.items ?? []), ...model.account]
    .filter((item) => item.current)
    .map((item) => item.label);

const viewer = (pathname: string) =>
  menuModel({ handle: 'avery', pathname, year: 2026 });

describe('menuModel: content per viewer', () => {
  it('signed out: Watch (Home, Discover), then Sign in', () => {
    const model = menuModel({
      handle: null,
      pathname: '/',
      year: 2026,
    });
    expect(labels(model.watch)).toEqual(['Home', 'Discover']);
    expect(model.you).toBeNull();
    expect(model.account).toEqual([]);
    expect(model.signIn).toEqual({
      current: false,
      id: 'signIn',
      kind: 'signIn',
      label: 'Sign in',
    });
  });

  it('signed in: Watch, You · @handle (four pages), the account line', () => {
    const model = viewer('/');
    expect(labels(model.watch)).toEqual(['Home', 'Discover']);
    expect(model.you?.handle).toBe('avery');
    expect(model.you?.items).toEqual([
      {
        current: false,
        href: '/u/avery',
        id: 'overview',
        kind: 'link',
        label: 'Overview',
      },
      {
        current: false,
        href: '/u/avery/library',
        id: 'library',
        kind: 'link',
        label: 'Library',
      },
      {
        current: false,
        href: '/u/avery/history',
        id: 'history',
        kind: 'link',
        label: 'History',
      },
      {
        current: false,
        href: '/u/avery/stats/2026',
        id: 'stats',
        kind: 'link',
        label: 'Stats',
      },
    ]);
    expect(labels(model.account)).toEqual(['Settings', 'Sign out']);
    expect(model.account[1]?.kind).toBe('signOut');
    expect(model.signIn).toBeNull();
  });

  it('never lists Circle', () => {
    const all = [
      ...viewer('/').watch,
      ...(viewer('/').you?.items ?? []),
      ...viewer('/').account,
    ];
    expect(labels(all)).not.toContain('Circle');
    expect(all.some((item) => 'href' in item && /circle/.test(item.href))).toBe(
      false,
    );
  });

  it('encodes the handle in its links', () => {
    const model = menuModel({
      handle: 'a b',
      pathname: '/',
      year: 2026,
    });
    expect(model.you?.items[0]).toMatchObject({ href: '/u/a%20b' });
  });
});

describe('menuModel: the current page', () => {
  it.each([
    ['/', ['Home']],
    ['/discover', ['Discover']],
    ['/discover/new', ['Discover']],
    ['/u/avery', ['Overview']],
    ['/u/avery/', ['Overview']],
    // the calendar and Circle are the profile's own tabs, not the menu's
    ['/u/avery/calendar', []],
    ['/u/avery/library', ['Library']],
    ['/u/avery/library/watchlist', ['Library']],
    ['/u/avery/history', ['History']],
    ['/u/avery/stats/2024', ['Stats']],
    ['/u/Avery/library', ['Library']],
    ['/settings', ['Settings']],
    ['/settings/connected-apps', ['Settings']],
  ])('%s marks %j', (pathname, expected) => {
    expect(current(viewer(pathname))).toEqual(expected);
  });

  it.each([
    '/1396/breaking-bad',
    '/discovery',
    '/genre/crime',
    '/u/avery/circle',
    '/u/averyx/library',
    '/u/someone-else',
    '/u/someone-else/library',
    '/settingsx',
  ])('%s marks nothing', (pathname) => {
    expect(current(viewer(pathname))).toEqual([]);
  });

  it('marks Home for a signed-out viewer too', () => {
    const model = menuModel({
      handle: null,
      pathname: '/',
      year: 2026,
    });
    expect(model.watch.map((item) => item.current)).toEqual([true, false]);
  });
});

describe('menuModel: Finish setting up', () => {
  const setup = {
    count: '2 of 5',
    next: 'watched',
    title: 'Finish setting up',
  } as const;

  it('leads the account line while setup is open, into its next step, back here after', () => {
    const model = menuModel({
      handle: 'avery',
      pathname: '/discover',
      setup,
      year: 2026,
    });
    expect(model.account[0]).toEqual({
      current: false,
      href: '/welcome?step=watched&next=%2Fdiscover',
      id: 'setup',
      kind: 'link',
      label: 'Finish setting up · 2 of 5',
    });
    expect(labels(model.account)).toEqual([
      'Finish setting up · 2 of 5',
      'Settings',
      'Sign out',
    ]);
  });

  it('is gone once setup is done or unknown', () => {
    expect(labels(viewer('/').account)).toEqual(['Settings', 'Sign out']);
  });
});
