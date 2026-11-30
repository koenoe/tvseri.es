import { readFileSync } from 'node:fs';
import {
  CONNECTION_SERVICES,
  ConnectionLinkCheckRequestSchema,
  type ConnectionService,
  LINK_CODE_LIFETIME_MS,
} from '@tvseri.es/schemas';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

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
        name: string;
        site: string;
        /** A sign-in kept in the site's own storage, read in its tab */
        storageOrigin?: string;
      }>
    >
  >;
}>;
type Consent = Readonly<{
  isCode: (code: unknown) => boolean;
  PENDING_TTL_MS: number;
}>;

const extensionFile = (file: string) =>
  new URL(`../../../../../../../extension/${file}`, import.meta.url);

const { SERVICE_IDS, SERVICES } = (await import(
  extensionFile('services.js').href
)) as Services;
const { isCode, PENDING_TTL_MS } = (await import(
  extensionFile('consent.js').href
)) as Consent;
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

  /**
   * Whether a service's session sits on subdomains too, so the extension
   * asks for them as well. Apple TV's is on tv.apple.com alone: asking for
   * more would read cookies it never needs. HBO Max's domain is its sign-in
   * API (api.hbomax.com), not the website.
   */
  const SUBDOMAINS: Readonly<
    Record<Exclude<ConnectionService, 'disney'>, boolean>
  > = {
    appletv: false,
    bbc: true,
    hbomax: true,
    netflix: true,
    prime: true,
  };

  it('reads Disney+ from its site’s storage, every other service from cookies', () => {
    expect(STORAGE_SERVICES).toEqual(['disney']);
    expect(SERVICES.disney?.cookieDomain).toBeUndefined();
  });

  it.each(COOKIE_SERVICES)(
    'may read %s’s cookies: its domain, and its subdomains when the session is there',
    (id) => {
      const domain = SERVICES[id]?.cookieDomain;
      expect(domain).toBeTypeOf('string');
      const own = manifest.host_permissions.filter(
        (host) =>
          host === `https://${domain}/*` || host.endsWith(`.${domain}/*`),
      );
      expect(own).toEqual(
        SUBDOMAINS[id as keyof typeof SUBDOMAINS]
          ? [`https://${domain}/*`, `https://*.${domain}/*`]
          : [`https://${domain}/*`],
      );
    },
  );

  // Its own origin only: no subdomains, nothing the read doesn't open
  it.each(STORAGE_SERVICES)(
    'may run its storage read in %s’s site, on that origin alone',
    (id) => {
      const origin = SERVICES[id]?.storageOrigin;
      expect(origin).toMatch(/^https:\/\/[a-z0-9.-]+$/);
      const host = new URL(origin ?? '').hostname;
      expect(
        manifest.host_permissions.filter((pattern) => pattern.includes(host)),
      ).toEqual([`${origin}/*`]);
      expect(host.endsWith(SERVICES[id]?.site ?? '')).toBe(true);
    },
  );

  // `scripting` draws the store's closest review: only while a service needs it
  it('asks for scripting exactly when a service is read from its site’s storage', () => {
    expect(manifest.permissions.includes('scripting')).toBe(
      STORAGE_SERVICES.length > 0,
    );
    expect(manifest.permissions).not.toContain('tabs');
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
