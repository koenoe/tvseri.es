import { readFileSync } from 'node:fs';
import {
  CONNECTION_SERVICES,
  CONNECTION_SIGN_IN,
  ConnectionLinkCheckRequestSchema,
  type ConnectionService,
  LINK_CODE_LIFETIME_MS,
  MANUAL_SYNC_SERVICES,
} from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { APP_TILES } from '@/components/brand/appTiles';

import { connectedService } from '.';

/**
 * The extension has no build step, so it keeps its own copy of what the site
 * and the API decide. Read as the extension runs it, typed here, as the web
 * doesn't compile the extension's JavaScript.
 */
type Services = Readonly<{
  SERVICE_IDS: ReadonlyArray<string>;
  SERVICES: Readonly<
    Record<
      string,
      Readonly<{
        cookieDomain?: string;
        /** The cookie whose presence means signed in */
        sessionCookie?: string;
        /** The popup tile's ground: the site's tile's colours */
        ground: string;
        name: string;
        /** How the popup sizes the logo: a wordmark by its width */
        shape: 'mark' | 'wordmark';
        site: string;
        /** A sign-in kept in the site's own storage, read in its tab */
        storageOrigin?: string;
        /** Synced only at the member's Sync now (MANUAL_SYNC_SERVICES) */
        manualSync?: true;
        /** The client id whose keys the storage read prefers */
        storageClientId?: string;
        /** How a sign-in kept in the site's storage is renewed in its tab */
        renewal?: Readonly<{
          clientKey: string;
          headers: Readonly<Record<string, string>>;
          url: string;
        }>;
      }>
    >
  >;
}>;
type Consent = Readonly<{
  isCode: (code: unknown) => boolean;
  PENDING_TTL_MS: number;
  /** What `request-state` may answer as `phase` */
  REQUEST_PHASES: ReadonlyArray<string>;
}>;

const extensionFile = (file: string) =>
  new URL(`../../../../../../../extension/${file}`, import.meta.url);

const { SERVICE_IDS, SERVICES } = (await import(
  extensionFile('services.js').href
)) as Services;
const { isCode, PENDING_TTL_MS, REQUEST_PHASES } = (await import(
  extensionFile('consent.js').href
)) as Consent;
const { PRODUCTION_ORIGIN } = (await import(
  extensionFile('origins.js').href
)) as Readonly<{ PRODUCTION_ORIGIN: string }>;
const manifest = JSON.parse(
  readFileSync(extensionFile('manifest.json'), 'utf8'),
) as Readonly<{
  host_permissions: ReadonlyArray<string>;
  permissions: ReadonlyArray<string>;
}>;

/** Disney+ keeps its sign-in in the site's storage; the rest in cookies */
const STORAGE_SERVICES = CONNECTION_SERVICES.filter(
  (id) => SERVICES[id]?.storageOrigin !== undefined,
);
const COOKIE_SERVICES = CONNECTION_SERVICES.filter(
  (id) => !STORAGE_SERVICES.includes(id),
);

describe('the extension and the site', () => {
  it('connect the same services, in the same order', () => {
    expect(SERVICE_IDS).toEqual(CONNECTION_SERVICES);
    expect(Object.keys(SERVICES).sort()).toEqual(
      [...CONNECTION_SERVICES].sort(),
    );
  });

  it.each(CONNECTION_SERVICES)('name %s and its sign-in site alike', (id) => {
    const card = connectedService(id);
    expect(SERVICES[id]?.name).toBe(card.name);
    expect(SERVICES[id]?.site).toBe(card.site);
  });

  // The site's sign-in table (`packages/schemas`), which the native app reads
  // with its link code: the extension's copy of it, field by field
  it.each(CONNECTION_SERVICES)(
    'reads %s’s session as the site’s table says',
    (id) => {
      const site = CONNECTION_SIGN_IN[id];
      const extension = SERVICES[id];
      expect(extension?.cookieDomain).toBe(site.cookieDomain);
      expect(extension?.sessionCookie).toBe(site.sessionCookie);
      expect(extension?.site).toBe(site.site);
      expect(extension?.storageOrigin).toBe(site.storage?.origin);
      expect(extension?.storageClientId).toBe(site.storage?.clientId);
      expect(extension?.renewal).toEqual(site.storage?.renewal);
    },
  );

  /**
   * Whether a service's session sits on subdomains too, so the extension
   * asks for them as well. Apple TV's is on tv.apple.com alone: asking for
   * more would read cookies it never needs. HBO Max's domain is its sign-in
   * API (api.hbomax.com), not the website. Paramount+'s sign-in cookies are
   * host-only on www.paramountplus.com.
   */
  const SUBDOMAINS: Readonly<
    Record<Exclude<ConnectionService, 'disney'>, boolean>
  > = {
    appletv: false,
    bbc: true,
    hbomax: true,
    netflix: true,
    paramount: false,
    prime: true,
  };

  /**
   * A service whose session cookie isn't Secure. Chrome hands an extension a
   * cookie only with the permission for the cookie's own URL, http for one
   * without Secure: an https-only grant drops it, and the member reads as
   * signed out. Paramount+'s CBS_COM is set without it (seen 1 Dec 2026).
   */
  const INSECURE_SESSION: ReadonlyArray<ConnectionService> = ['paramount'];

  it('reads Disney+ from its site’s storage, every other service from cookies', () => {
    expect(STORAGE_SERVICES).toEqual(['disney']);
    expect(SERVICES.disney?.cookieDomain).toBeUndefined();
  });

  // The whole list, compared exactly: a wildcard, another host or
  // `<all_urls>` slipped in fails here
  it('asks for exactly the hosts its services and the site need', () => {
    const cookieHosts = COOKIE_SERVICES.flatMap((id) => {
      const domain = SERVICES[id]?.cookieDomain;
      const secure = SUBDOMAINS[id as keyof typeof SUBDOMAINS]
        ? [`https://${domain}/*`, `https://*.${domain}/*`]
        : [`https://${domain}/*`];
      return INSECURE_SESSION.includes(id)
        ? [...secure, `http://${domain}/*`]
        : secure;
    });
    const storageHosts = STORAGE_SERVICES.map(
      (id) => `${SERVICES[id]?.storageOrigin}/*`,
    );
    expect([...manifest.host_permissions].sort()).toEqual(
      [...cookieHosts, ...storageHosts, `${PRODUCTION_ORIGIN}/*`].sort(),
    );
  });

  // `scripting` draws the store's closest review: only while a service needs it
  it('asks for exactly the permissions its reads need', () => {
    const expected = [
      ...(COOKIE_SERVICES.length > 0 ? ['cookies'] : []),
      ...(STORAGE_SERVICES.length > 0 ? ['scripting'] : []),
      'storage',
    ];
    expect([...manifest.permissions].sort()).toEqual(expected.sort());
  });

  it.each(STORAGE_SERVICES)('runs its storage read on %s’s own site', (id) => {
    const origin = SERVICES[id]?.storageOrigin;
    expect(origin).toMatch(/^https:\/\/[a-z0-9.-]+$/);
    expect(
      new URL(origin ?? '').hostname.endsWith(SERVICES[id]?.site ?? ''),
    ).toBe(true);
  });

  // The site's one list, copied: each syncs at the member's Sync now
  it('syncs by hand exactly the site’s manual-sync services', () => {
    expect(
      CONNECTION_SERVICES.filter((id) => SERVICES[id]?.manualSync === true),
    ).toEqual([...MANUAL_SYNC_SERVICES]);
  });

  // A Sync now hands over a fresh session without Continue: only one the
  // extension renews in the service's own tab
  it('renews every manual-sync service in its own tab', () => {
    for (const id of MANUAL_SYNC_SERVICES) {
      expect(STORAGE_SERVICES).toContain(id);
    }
  });

  // The token it hands over is the client the API reads as: its storage
  // read prefers that client's keys, and it renews as the API's reads ask
  it('renews Disney+ as the client the API reads with', () => {
    const client = readFileSync(
      new URL(
        '../../../../../../../api/src/lib/disney/client.ts',
        import.meta.url,
      ),
      'utf8',
    );
    const renewal = CONNECTION_SIGN_IN.disney.storage?.renewal;
    expect(renewal?.headers['x-bamsdk-client-id']).toBe(
      CONNECTION_SIGN_IN.disney.storage?.clientId,
    );
    for (const [name, value] of Object.entries(renewal?.headers ?? {})) {
      expect(client).toContain(`'${name}': '${value}'`);
    }
    // Disney's own host, over https: the tab's fetch goes nowhere else
    expect(new URL(renewal?.url ?? '').origin).toBe(
      'https://disney.api.edge.bamgrid.com',
    );
  });

  it.each(CONNECTION_SERVICES)(
    'draws %s’s popup tile on the site’s tile ground',
    (id) => {
      const colours = SERVICES[id]?.ground.match(/#[0-9a-f]{6}/gi) ?? [];
      expect(colours.length).toBeGreaterThan(0);
      for (const colour of colours) {
        expect(APP_TILES[id].tile.ground.toLowerCase()).toContain(
          colour === '#000000' ? 'bg-black' : colour.toLowerCase(),
        );
      }
    },
  );

  /**
   * The iOS app reads Disney+'s storage in its own web view with the
   * extension's function: `ConnectionStorageRead.swift` holds
   * `renewDisneySignIn`'s body word for word (as its multi-line string
   * reads at runtime), so a change here follows there.
   */
  it('lends the iOS app its Disney+ read, word for word', () => {
    const signature = 'async function renewDisneySignIn(clientId, renewal) {\n';
    const background = readFileSync(extensionFile('background.js'), 'utf8');
    const start = background.indexOf(signature);
    expect(start).toBeGreaterThan(-1);
    const body = background.slice(
      start + signature.length,
      background.indexOf('\n}\n', start),
    );
    const swift = readFileSync(
      new URL(
        '../../../../../../../ios/Core/Sources/Core/Settings/ConnectionStorageRead.swift',
        import.meta.url,
      ),
      'utf8',
    );
    // A multi-line Swift string drops the indentation of its closing quotes
    const literal =
      /private static let renewBody = """\n([\s\S]*?)\n(\s*)"""/.exec(swift);
    const indent = literal?.[2] ?? '';
    const swiftBody = (literal?.[1] ?? '')
      .split('\n')
      .map((line) => line.slice(indent.length))
      .join('\n');
    expect(swiftBody).toBe(body);
  });

  /**
   * The iOS app's tiles are the extension's own marks, a file each: only the
   * fill is dropped (the tile tints them), and Prime Video's box is cropped to
   * its wordmark, as the site's is.
   */
  it.each(CONNECTION_SERVICES)(
    'draws %s in the iOS app with the extension’s mark',
    (id) => {
      const extension = readFileSync(
        extensionFile(`icons/services/${id}.svg`),
        'utf8',
      ).trim();
      const app = readFileSync(
        new URL(
          `../../../../../../../ios/App/Resources/Assets.xcassets/ServiceMarks/ServiceMark.${id}.imageset/mark.svg`,
          import.meta.url,
        ),
        'utf8',
      ).trim();
      const colour = /fill="#([0-9a-f]{6})"/.exec(extension)?.[1] ?? '';
      const uncoloured = extension.replace(` fill="#${colour}"`, '');
      const site =
        id === 'prime'
          ? uncoloured.replace('viewBox="0 0 24 24"', 'viewBox="0 7.9 24 8.2"')
          : uncoloured;
      expect(app).toBe(site);
    },
  );

  it.each(CONNECTION_SERVICES)(
    'sizes %s’s popup logo as the site’s tile does',
    (id) => {
      expect(SERVICES[id]?.shape).toBe(APP_TILES[id].tile.shape);
    },
  );

  // The site's engineer reads the contract there: every phase has its row
  it('documents every request-state phase in its README', () => {
    const readme = readFileSync(extensionFile('README.md'), 'utf8');
    const rows = [...readme.matchAll(/^\| `([a-z-]+)` \|/gm)].map(
      ([, phase]) => phase,
    );
    expect(rows).toEqual(expect.arrayContaining([...REQUEST_PHASES]));
  });

  it('keeps a site’s request as long as its code lives', () => {
    expect(PENDING_TTL_MS).toBe(LINK_CODE_LIFETIME_MS);
  });

  it.each([
    '0000',
    '4829',
    '482',
    '48290',
    '48a9',
    ' 4829',
    '4829\n',
    '٤٨٢٩',
    '',
    4829,
    null,
    undefined,
  ])('takes the code %j as the API does', (code) => {
    expect(isCode(code)).toBe(v.is(ConnectionLinkCheckRequestSchema, { code }));
  });
});
