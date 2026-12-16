import { describe, expect, it } from 'vitest';

import { CONNECTION_SERVICES } from './connection-service';
import {
  CONNECTION_SIGN_IN,
  COOKIE_SIGN_IN_SERVICES,
  isSignInCookie,
} from './connection-sign-in';
import { MANUAL_SYNC_SERVICES } from './connection-sync-policy';

/** The part of a site's name before its first slash: "bbc.co.uk/iplayer" */
const hostOf = (site: string) => site.split('/')[0] ?? '';

describe('the sign-in table', () => {
  it('reads every service from cookies or from its site’s storage, never both', () => {
    expect(Object.keys(CONNECTION_SIGN_IN).sort()).toEqual(
      [...CONNECTION_SERVICES].sort(),
    );
    for (const id of CONNECTION_SERVICES) {
      const signIn = CONNECTION_SIGN_IN[id];
      const cookies = signIn.cookieDomain !== undefined;
      expect(cookies, `${id}: sessionCookie`).toBe(
        signIn.sessionCookie !== undefined,
      );
      expect(cookies, `${id}: storage`).toBe(signIn.storage === undefined);
      if (signIn.storage) {
        expect(signIn.storage.clientId).not.toBe('');
        expect(signIn.storage.renewal.headers['x-bamsdk-client-id']).toBe(
          signIn.storage.clientId,
        );
        expect(new URL(signIn.storage.renewal.url).protocol).toBe('https:');
        expect(
          hostOf(signIn.site).endsWith(
            new URL(signIn.storage.origin).hostname.replace(/^www\./, ''),
          ),
        ).toBe(true);
      }
    }
    // Disney+ alone keeps its sign-in in its storage: the manual-sync service
    expect(COOKIE_SIGN_IN_SERVICES).toEqual(
      CONNECTION_SERVICES.filter((id) => !MANUAL_SYNC_SERVICES.includes(id)),
    );
  });

  it.each(CONNECTION_SERVICES)(
    'opens %s’s sign-in over https, on the site the copy names',
    (id) => {
      const { site, url } = CONNECTION_SIGN_IN[id];
      const page = new URL(url);
      expect(page.protocol).toBe('https:');
      expect(page.search).toBe('');
      // www. is the page's, the bare name the copy's
      expect(page.hostname.replace(/^www\./, '')).toBe(hostOf(site));
    },
  );
});

describe('isSignInCookie', () => {
  it('takes the domain itself and its subdomains, with or without the dot', () => {
    expect(isSignInCookie('netflix', { domain: '.netflix.com' })).toBe(true);
    expect(isSignInCookie('netflix', { domain: 'www.netflix.com' })).toBe(true);
    expect(isSignInCookie('netflix', { domain: 'NETFLIX.COM' })).toBe(true);
    expect(isSignInCookie('netflix', { domain: '.api.netflix.com' })).toBe(
      true,
    );
  });

  it('leaves a parent, a look-alike and another service’s account out', () => {
    expect(isSignInCookie('netflix', { domain: '.com' })).toBe(false);
    expect(isSignInCookie('netflix', { domain: '.notnetflix.com' })).toBe(
      false,
    );
    expect(isSignInCookie('netflix', { domain: '.xnetflix.com' })).toBe(false);
    // The way to Prime Video signs in with an Amazon account
    expect(isSignInCookie('prime', { domain: '.amazon.com' })).toBe(false);
  });

  it('reads Paramount+’s from its host alone, as Chrome reads that domain', () => {
    expect(
      isSignInCookie('paramount', { domain: 'www.paramountplus.com' }),
    ).toBe(true);
    expect(isSignInCookie('paramount', { domain: '.paramountplus.com' })).toBe(
      false,
    );
  });

  it('takes no cookie for a service whose sign-in is in its storage', () => {
    expect(isSignInCookie('disney', { domain: '.disneyplus.com' })).toBe(false);
  });
});
