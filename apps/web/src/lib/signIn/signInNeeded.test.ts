import { describe, expect, it } from 'vitest';

import signInNeededFor from './signInNeeded';

const BACK =
  'Sign in with Apple, Google or an email code, and you’re straight back here.';

const page = (title: string, body: string) => ({ body, kind: 'page', title });

const SETTINGS = page(
  'Sign in to open your settings.',
  `Your settings live in your account. ${BACK}`,
);

describe('signInNeededFor', () => {
  it.each([
    '/settings',
    '/settings/',
    '/settings/profile',
    '/settings/passkeys',
    '/settings/streaming-services',
  ])('%s opens your settings', (pathname) => {
    expect(signInNeededFor(pathname)).toEqual(SETTINGS);
  });

  it.each(['/settings/import', '/settings/import/netflix'])(
    '%s imports your watch history',
    (pathname) => {
      expect(signInNeededFor(pathname)).toEqual(
        page(
          'Sign in to import your watch history.',
          `Your history goes into your account. ${BACK}`,
        ),
      );
    },
  );

  // The page is Connected apps; `/settings/connections` is the extension's
  // JSON route and never draws this page
  it.each(['/settings/connected-apps', '/settings/connected-apps/netflix'])(
    '%s connects your services',
    (pathname) => {
      expect(signInNeededFor(pathname)).toEqual(
        page(
          'Sign in to connect your services.',
          `Your connected services live in your account. ${BACK}`,
        ),
      );
    },
  );

  it('/settings/data exports or deletes your data', () => {
    expect(signInNeededFor('/settings/data')).toEqual(
      page(
        'Sign in to export or delete your data.',
        `Your data lives in your account. ${BACK}`,
      ),
    );
  });

  it('/welcome finishes setting up', () => {
    expect(signInNeededFor('/welcome')).toEqual(
      page(
        'Sign in to finish setting up.',
        `Your library starts in your account. Joining is free. ${BACK}`,
      ),
    );
  });

  it.each([
    ['/u/maria', 'maria'],
    ['/u/maria/', 'maria'],
    ['/u/maria/history', 'maria'],
    ['/u/r%C3%A9my', 'rémy'],
  ])('%s is the profile of @%s', (pathname, username) => {
    expect(signInNeededFor(pathname)).toEqual({ kind: 'profile', username });
  });

  // A segment that only starts the same is another page
  it.each([
    '/',
    '/library',
    '/settingsx',
    '/settings-old',
    '/welcomed',
    '/u',
    '/u/',
    '/user/maria',
    '/u/%E0%A4%A',
  ])('%s keeps the general words', (pathname) => {
    expect(signInNeededFor(pathname)).toEqual(
      page(
        'Sign in, so we know your name.',
        `Your settings live in your account. ${BACK}`,
      ),
    );
  });
});
