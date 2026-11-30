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
      Readonly<{ cookieDomain: string; name: string; site: string }>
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
) as Readonly<{ host_permissions: ReadonlyArray<string> }>;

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
  const SUBDOMAINS: Readonly<Record<ConnectionService, boolean>> = {
    appletv: false,
    bbc: true,
    hbomax: true,
    netflix: true,
    prime: true,
  };

  it.each(CONNECTION_SERVICES)(
    'may read %s’s cookies: its domain, and its subdomains when the session is there',
    (id) => {
      const domain = SERVICES[id]?.cookieDomain;
      const own = manifest.host_permissions.filter(
        (host) =>
          host === `https://${domain}/*` || host.endsWith(`.${domain}/*`),
      );
      expect(own).toEqual(
        SUBDOMAINS[id]
          ? [`https://${domain}/*`, `https://*.${domain}/*`]
          : [`https://${domain}/*`],
      );
    },
  );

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
