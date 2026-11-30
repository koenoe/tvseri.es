import { afterEach, describe, expect, it, vi } from 'vitest';

import { cookieJar } from '@/lib/connections/jar';

import { openSession, SITE } from './viewingActivity';

afterEach(() => {
  vi.unstubAllGlobals();
});

const JAR = [
  {
    domain: '.netflix.com',
    expiresDate: null,
    httpOnly: true,
    name: 'NetflixId',
    path: '/',
    sameSite: null,
    secure: true,
    value: 'session-value',
  },
];

const browse = (html: string) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(html, { headers: { 'content-type': 'text/html' } }),
    ),
  );

describe('openSession', () => {
  // A shared account: Beth's browser reads Beth, but the page's userInfo
  // names the account (`guid`, Koen's) before the profile on screen
  // (`userGuid`), so every member on the account was linked as Koen
  it('reads the profile on screen (userGuid), not the account’s first guid', async () => {
    browse(
      '<script>netflix.reactContext = {"models":{"userInfo":{"data":{"accountOwnerName":"Koen","guid":"OWNERGUID000000001","name":"Beth","userGuid":"BETHGUID0000000002"}},"serverDefs":{"data":{"BUILD_IDENTIFIER":"v1"}}}};</script>',
    );
    const opened = await openSession(cookieJar(JAR, SITE));
    expect(opened.ok && opened.session.guid).toBe('BETHGUID0000000002');
  });

  it('still reads a page that names only a guid', async () => {
    browse(
      '<script>netflix = {"BUILD_IDENTIFIER":"v1","guid":"PROFILEGUID00000001"};</script>',
    );
    const opened = await openSession(cookieJar(JAR, SITE));
    expect(opened.ok && opened.session.guid).toBe('PROFILEGUID00000001');
  });
});
