import profilePath from '@/lib/routing/profilePath';
import statsPath from '@/lib/routing/statsPath';

type MenuId =
  | 'calendar'
  | 'discover'
  | 'history'
  | 'home'
  | 'library'
  | 'overview'
  | 'settings'
  | 'signIn'
  | 'signOut'
  | 'stats';

type Common = Readonly<{
  /** `aria-current="page"`: the rule and the step */
  current: boolean;
  id: MenuId;
  label: string;
}>;

export type MenuItem = Common &
  (
    | Readonly<{ href: string; kind: 'link' }>
    | Readonly<{ kind: 'signIn' | 'signOut' }>
  );

export type MenuModel = Readonly<{
  /** Signed in: Settings, Sign out */
  account: ReadonlyArray<MenuItem>;
  /** Signed out */
  signIn: MenuItem | null;
  watch: ReadonlyArray<MenuItem>;
  you: Readonly<{ handle: string; items: ReadonlyArray<MenuItem> }> | null;
}>;

const within = (path: string, base: string) =>
  path === base || path.startsWith(`${base}/`);

/**
 * The viewer's own profile page the path is on: '' (the overview),
 * `calendar`, `library`, `history`, `stats`, … or null when it is not their profile.
 */
function ownProfileSegment(pathname: string, handle: string): string | null {
  const match = /^\/u\/([^/]+)\/?(?:([^/]+).*)?$/.exec(pathname);
  if (!match?.[1]) {
    return null;
  }
  let name: string;
  try {
    name = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  return name.toLowerCase() === handle.toLowerCase() ? (match[2] ?? '') : null;
}

/**
 * The menu for a viewer (`handle` from the display cookie, cosmetic) on
 * `pathname`, read when the menu opens: no
 * `usePathname`, so the header stays in the static shell. Profile pages mark
 * by prefix (`/u/{handle}/library/…` marks Library); Circle is not in the
 * menu. `year` is the Stats link's (the profile tab's: the current UTC year).
 */
export function menuModel({
  handle,
  pathname,
  year,
}: Readonly<{
  handle: string | null;
  pathname: string;
  year: number;
}>): MenuModel {
  const watch: ReadonlyArray<MenuItem> = [
    {
      current: pathname === '/',
      href: '/',
      id: 'home',
      kind: 'link',
      label: 'Home',
    },
    {
      current: within(pathname, '/discover'),
      href: '/discover',
      id: 'discover',
      kind: 'link',
      label: 'Discover',
    },
  ];

  if (!handle) {
    return {
      account: [],
      signIn: {
        current: false,
        id: 'signIn',
        kind: 'signIn',
        label: 'Sign in',
      },
      watch,
      you: null,
    };
  }

  const segment = ownProfileSegment(pathname, handle);
  const page = (
    id: MenuId,
    label: string,
    pageSegment: string,
    href: string,
  ): MenuItem => ({
    current: segment === pageSegment,
    href,
    id,
    kind: 'link',
    label,
  });

  const account: ReadonlyArray<MenuItem> = [
    {
      current: within(pathname, '/settings'),
      href: '/settings',
      id: 'settings',
      kind: 'link',
      label: 'Settings',
    },
    {
      current: false,
      id: 'signOut',
      kind: 'signOut',
      label: 'Sign out',
    },
  ];

  return {
    account,
    signIn: null,
    watch,
    you: {
      handle,
      items: [
        // the calendar and Circle stay the profile's own tabs
        page('overview', 'Overview', '', profilePath(handle)),
        page('library', 'Library', 'library', profilePath(handle, 'library')),
        page('history', 'History', 'history', profilePath(handle, 'history')),
        page('stats', 'Stats', 'stats', statsPath(handle, year)),
      ],
    },
  };
}
