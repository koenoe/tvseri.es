import { describe, expect, it } from 'vitest';

import { GET } from './route';

type Component = Readonly<{ '#'?: string; '/'?: string; exclude?: boolean }>;

const answer = async () => {
  const body: {
    applinks: { details: [{ appIDs: string[]; components: Component[] }] };
    webcredentials: unknown;
  } = await GET().json();
  return body;
};

/** Apple's documented patterns: `*` any run, `?` one character, `$(digit)` */
const matches = (pattern: string, value: string) =>
  new RegExp(
    `^${pattern
      .replaceAll('$(digit)', '\u0000')
      .replaceAll(/[.+^${}()|[\]\\]/g, '\\$&')
      .replaceAll('?', '.')
      .replaceAll('*', '.*')
      .replaceAll('\u0000', '\\d')}$`,
  ).test(value);

/** Whether iOS hands a link to the app: the first component to match decides */
const opensTheApp = async (link: string) => {
  const url = new URL(link, 'https://www.tvseri.es');
  const { applinks } = await answer();
  const first = applinks.details[0].components.find(
    (component) =>
      matches(component['/'] ?? '*', url.pathname) &&
      matches(component['#'] ?? '*', url.hash.slice(1)),
  );
  return first !== undefined && !first.exclude;
};

describe('the Apple app site association', () => {
  it('ties the iOS app to www, as JSON the CDN keeps', async () => {
    const response = GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=86400, s-maxage=86400, stale-while-revalidate=21600',
    );
    const { applinks, webcredentials } = await answer();
    expect(applinks.details[0].appIDs).toEqual(['DKH28E327P.es.tvseri.app']);
    expect(webcredentials).toEqual({ apps: ['DKH28E327P.es.tvseri.app'] });
  });

  it.each([
    '/287238/furious',
    '/287238',
    '/136315/the-bear?season=2&episode=6',
    '/person/17419/bryan-cranston',
    '/u/juno',
    '/u/juno/library/favourites',
    '/u/juno/stats/2026',
  ])('opens the app on %s', async (link) => {
    expect(await opensTheApp(link)).toBe(true);
  });

  it.each([
    '/',
    '/discover',
    '/genre/crime',
    '/person',
    '/u/',
    '/settings/connected-apps',
    '/welcome',
    '/privacy',
    '/extension',
    // The sign-in, on the web and in the app
    '/sign-in/ios?code=1&state=2',
    '/sign-in/error',
    '/api/auth/callback?code=1&state=2',
    // The address a web sign-in returns to
    '/287238/furious#web',
    // A year's pictures
    '/u/juno/stats/2026/card?format=story',
    '/u/juno/stats/2026/opengraph-image',
  ])('leaves %s to the browser', async (link) => {
    expect(await opensTheApp(link)).toBe(false);
  });
});
