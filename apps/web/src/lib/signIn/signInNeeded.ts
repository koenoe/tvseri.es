/** What the sign-in-needed page says on a page that isn't a profile */
type SignInWords = Readonly<{ body: string; title: string }>;

export type SignInNeeded =
  | Readonly<{ kind: 'profile'; username: string }>
  | (SignInWords & Readonly<{ kind: 'page' }>);

const BACK =
  'Sign in with Apple, Google or an email code, and you’re straight back here.';

const SETTINGS_BODY = `Your settings live in your account. ${BACK}`;

/** Where nothing more is known: the words the 401 always had */
const GENERAL: SignInWords = {
  body: SETTINGS_BODY,
  title: 'Sign in, so we know your name.',
};

/** Most specific first: `/settings` takes every Settings page not named above it */
const PAGES: ReadonlyArray<readonly [prefix: string, words: SignInWords]> = [
  [
    '/settings/import',
    {
      body: `Your history goes into your account. ${BACK}`,
      title: 'Sign in to import your watch history.',
    },
  ],
  [
    '/settings/connected-apps',
    {
      body: `Your connected services live in your account. ${BACK}`,
      title: 'Sign in to connect your services.',
    },
  ],
  [
    '/settings/data',
    {
      body: `Your data lives in your account. ${BACK}`,
      title: 'Sign in to export or delete your data.',
    },
  ],
  [
    '/settings',
    { body: SETTINGS_BODY, title: 'Sign in to open your settings.' },
  ],
  [
    '/welcome',
    {
      body: `Your library starts in your account. Joining is free. ${BACK}`,
      title: 'Sign in to finish setting up.',
    },
  ],
];

const PROFILE_PATH = /^\/u\/([^/]+)(?:\/|$)/;

function profileOf(pathname: string): string | null {
  const segment = PROFILE_PATH.exec(pathname)?.[1];
  if (!segment) {
    return null;
  }
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** The path is the prefix or a page under it, never a segment that only starts the same */
const isUnder = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

/**
 * What the 401 says, from the URL alone (`unauthorized.tsx` gets no params):
 * on someone's profile, whose it is (their public stats are the way out);
 * elsewhere, what signing in opens on this page.
 */
export default function signInNeededFor(pathname: string): SignInNeeded {
  const username = profileOf(pathname);
  if (username) {
    return { kind: 'profile', username };
  }
  const words =
    PAGES.find(([prefix]) => isUnder(pathname, prefix))?.[1] ?? GENERAL;
  return { kind: 'page', ...words };
}
