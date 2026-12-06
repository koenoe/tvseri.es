import { describe, expect, it } from 'vitest';

import { RESERVED_SEGMENTS } from '@/lib/routing/reservedSegments';

import { GET } from './route';

const APP_ID = 'DKH28E327P.es.tvseri.app';

type Component = Readonly<{ '/': string; exclude?: boolean }>;

/** Apple's path pattern: `*` any run of characters (slashes too), `?` exactly one */
const matches = (pattern: string, path: string) =>
  new RegExp(
    `^${pattern
      .split('')
      .map((char) =>
        char === '*'
          ? '.*'
          : char === '?'
            ? '.'
            : char.replace(/[.+^${}()|[\]\\]/g, '\\$&'),
      )
      .join('')}$`,
  ).test(path);

/** What the app opens: the first component that matches, unless it excludes */
const opensInApp = (components: ReadonlyArray<Component>, path: string) => {
  const found = components.find((component) => matches(component['/'], path));
  return found !== undefined && !found.exclude;
};

const association = async () =>
  (await GET().json()) as {
    applinks: { details: [{ appIDs: string[]; components: Component[] }] };
    webcredentials: { apps: string[] };
  };

describe('the Apple app site association', () => {
  it('ties the iOS app to www: its https sign-in callback and the paths it handles', async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=86400, s-maxage=86400, stale-while-revalidate=21600',
    );
    const body = await association();
    expect(body.webcredentials).toEqual({ apps: [APP_ID] });
    expect(body.applinks.details).toHaveLength(1);
    expect(body.applinks.details[0].appIDs).toEqual([APP_ID]);
  });

  it.each([
    '/136315/the-bear',
    '/136315',
    '/1396/breaking-bad',
    '/900001/the-bear-airing',
  ])('opens the series page %s in the app', async (path) => {
    const { applinks } = await association();
    expect(opensInApp(applinks.details[0].components, path)).toBe(true);
  });

  it.each([
    '/',
    '/person/17419/bryan-cranston',
    '/u/alex',
    '/u/alex/library',
    '/settings',
    '/discover',
    '/sign-in/ios',
    '/api/app/me',
    '/.well-known/apple-app-site-association',
    '/robots.txt',
    '/0123',
    ...RESERVED_SEGMENTS.map((segment) => `/${segment}`),
  ])(
    'leaves %s to the website: the app doesn’t handle it yet',
    async (path) => {
      const { applinks } = await association();
      expect(opensInApp(applinks.details[0].components, path)).toBe(false);
    },
  );
});
