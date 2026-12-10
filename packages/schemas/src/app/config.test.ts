import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import {
  APP_CONFIG_DEFAULTS,
  AppConfigAnswerSchema,
  AppConfigSchema,
} from './config';

const BUILDS = { ios: { minimum: 3, recommended: 5 } };

const withLinkPath = (path: string) => ({
  builds: BUILDS,
  settings: {
    webLinks: [
      {
        id: 'import',
        path,
        subtitle: 'Bring your watch history in',
        title: 'Import from a CSV file',
      },
    ],
  },
});

describe('AppConfigSchema', () => {
  it('accepts its own defaults', () => {
    expect(v.parse(AppConfigSchema, APP_CONFIG_DEFAULTS)).toEqual(
      APP_CONFIG_DEFAULTS,
    );
  });

  it('holds the On tvseri.es rows, in the order the app shows them', () => {
    expect(APP_CONFIG_DEFAULTS.settings.webLinks).toEqual([
      {
        id: 'connected-apps',
        path: '/settings/connected-apps',
        subtitle:
          'Sync what you watch automatically, with the tvseri.es browser extension',
        title: 'Connect streaming services',
      },
      {
        id: 'import',
        path: '/settings/import',
        subtitle: 'Bring your watch history in',
        title: 'Import from a CSV file',
      },
      {
        id: 'export',
        path: '/settings/data',
        subtitle: 'Download everything you’ve tracked',
        title: 'Export your history',
      },
    ]);
  });

  it('keeps a builds-only record’s builds and gives it the default settings', () => {
    expect(v.parse(AppConfigSchema, { builds: BUILDS })).toEqual({
      builds: BUILDS,
      settings: APP_CONFIG_DEFAULTS.settings,
    });
  });

  it('accepts edited copy on a path of our own', () => {
    expect(v.parse(AppConfigSchema, withLinkPath('/import'))).toEqual(
      withLinkPath('/import'),
    );
  });

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'settings/import',
    '/\t/evil.example',
    '',
  ])('refuses the path %j: the app opens only our own site', (path) => {
    expect(v.safeParse(AppConfigSchema, withLinkPath(path)).success).toBe(
      false,
    );
  });

  it('refuses a link with no title', () => {
    const config = withLinkPath('/settings/import');
    const [link] = config.settings.webLinks;
    expect(
      v.safeParse(AppConfigSchema, {
        ...config,
        settings: { webLinks: [{ ...link, title: '' }] },
      }).success,
    ).toBe(false);
  });

  it('refuses a link id it doesn’t know', () => {
    const config = withLinkPath('/settings/import');
    const [link] = config.settings.webLinks;
    expect(
      v.safeParse(AppConfigSchema, {
        ...config,
        settings: { webLinks: [{ ...link, id: 'watch-parties' }] },
      }).success,
    ).toBe(false);
  });
});

describe('AppConfigAnswerSchema', () => {
  it('accepts the default settings as the app answer', () => {
    const answer = { settings: APP_CONFIG_DEFAULTS.settings };
    expect(v.parse(AppConfigAnswerSchema, answer)).toEqual(answer);
  });

  it('never carries the build gate: that is the server’s own', () => {
    expect(
      v.safeParse(AppConfigAnswerSchema, APP_CONFIG_DEFAULTS).success,
    ).toBe(false);
  });
});
