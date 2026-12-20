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

  it('keeps a builds-only record’s builds and gives it the default settings and ways in', () => {
    expect(v.parse(AppConfigSchema, { builds: BUILDS })).toEqual({
      builds: BUILDS,
      connections: { closed: [] },
      integrity: { mode: 'report' },
      settings: APP_CONFIG_DEFAULTS.settings,
      signIn: APP_CONFIG_DEFAULTS.signIn,
    });
  });

  it('accepts edited copy on a path of our own', () => {
    expect(v.parse(AppConfigSchema, withLinkPath('/import'))).toEqual({
      ...withLinkPath('/import'),
      connections: { closed: [] },
      integrity: { mode: 'report' },
      signIn: APP_CONFIG_DEFAULTS.signIn,
    });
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
  it('accepts the default settings and ways in as the app answer', () => {
    const answer = {
      settings: APP_CONFIG_DEFAULTS.settings,
      signIn: APP_CONFIG_DEFAULTS.signIn,
      welcome: {
        failed: 'Welcome didn’t load',
        failedBody: 'Check your connection and try again.',
        later: 'Set up later',
        steps: ['services', 'watching', 'watched', 'username', 'history'],
        tryAgain: 'Try again',
      },
    };
    expect(v.parse(AppConfigAnswerSchema, answer)).toEqual(answer);
  });

  it('never carries the build gate: that is the server’s own', () => {
    expect(
      v.safeParse(AppConfigAnswerSchema, APP_CONFIG_DEFAULTS).success,
    ).toBe(false);
  });
});

describe('AppConfigSchema integrity', () => {
  it('reads a record saved before App Attest as report: logged, never refused', () => {
    expect(v.parse(AppConfigSchema, { builds: BUILDS }).integrity).toEqual({
      mode: 'report',
    });
  });

  it.each(['off', 'report', 'enforce'] as const)(
    'keeps a stored %s mode',
    (mode) => {
      expect(
        v.parse(AppConfigSchema, { builds: BUILDS, integrity: { mode } })
          .integrity.mode,
      ).toBe(mode);
    },
  );

  it('refuses a mode it doesn’t know, so an edit can’t save a typo', () => {
    expect(
      v.safeParse(AppConfigSchema, {
        builds: BUILDS,
        integrity: { mode: 'enforced' },
      }).success,
    ).toBe(false);
  });

  it('never tells the app the mode: the answer’s strict schema has no field for it', () => {
    expect(
      v.safeParse(AppConfigAnswerSchema, {
        integrity: { mode: 'report' },
        settings: APP_CONFIG_DEFAULTS.settings,
      }).success,
    ).toBe(false);
  });
});

describe('AppConfigSchema signIn', () => {
  const withWays = (ways: unknown) => ({
    builds: BUILDS,
    signIn: { others: 'Other ways to sign in', title: 'Sign in', ways },
  });

  it('gives a record saved before the ways in the default ones: Apple, a passkey, Google, email', () => {
    expect(
      v
        .parse(AppConfigSchema, { builds: BUILDS })
        .signIn.ways.map(({ id }) => id),
    ).toEqual(['apple', 'passkey', 'google', 'code']);
  });

  it('keeps an edited list in its own order, with a new provider and the passkey hook', () => {
    const ways = [
      { id: 'passkey', label: 'Use a passkey' },
      { id: 'microsoft', label: 'Continue with Microsoft' },
      { id: 'apple', label: 'Continue with Apple' },
    ];
    expect(v.parse(AppConfigSchema, withWays(ways)).signIn.ways).toEqual(ways);
  });

  it.each([
    ['no ways at all', []],
    [
      'an id that isn’t safe in the authorize URL',
      [{ id: 'Google/x', label: 'G' }],
    ],
    ['an empty label', [{ id: 'google', label: '' }]],
    ['an empty line', [{ detail: '', id: 'code', label: 'Email' }]],
  ])('refuses %s, so an edit can’t save it', (_, ways) => {
    expect(v.safeParse(AppConfigSchema, withWays(ways)).success).toBe(false);
  });
});

describe('AppConfigSchema connections', () => {
  it('has every service open until a record closes one', () => {
    expect(
      v.parse(AppConfigSchema, { builds: BUILDS }).connections.closed,
    ).toEqual([]);
  });

  it('keeps the record, and its build gate, with a service this server doesn’t know', () => {
    const record = { builds: BUILDS, connections: { closed: ['later'] } };
    expect(v.parse(AppConfigSchema, record)).toMatchObject(record);
  });
});
