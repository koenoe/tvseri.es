import { afterEach, describe, expect, it, vi } from 'vitest';

import { secretFromCookies } from '@/lib/connections/jar';
import { netflixReader } from './reader';
import { openSession } from './viewingActivity';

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
    const opened = await openSession(JAR);
    expect(opened.ok && opened.session.guid).toBe('BETHGUID0000000002');
  });

  it('still reads a page that names only a guid', async () => {
    browse(
      '<script>netflix = {"BUILD_IDENTIFIER":"v1","guid":"PROFILEGUID00000001"};</script>',
    );
    const opened = await openSession(JAR);
    expect(opened.ok && opened.session.guid).toBe('PROFILEGUID00000001');
  });

  // Links made before the reader took userGuid (30 Nov 2026) stored the
  // page's first guid. Read as a different profile, every such connection
  // stopped with profile-changed; it is the same link, so it still opens,
  // on the profile on screen
  it('opens a connection linked under the page’s first guid, on the profile on screen', async () => {
    browse(
      '<script>netflix.reactContext = {"models":{"userInfo":{"data":{"guid":"OWNERGUID000000001","userGuid":"KOENGUID0000000003"}},"serverDefs":{"data":{"BUILD_IDENTIFIER":"v1"}}}};</script>',
    );
    const opened = await netflixReader.open(
      secretFromCookies(JAR),
      'OWNERGUID000000001',
    );
    expect(opened.ok).toBe(true);
  });

  it('still stops when the stored profile is neither guid on the page', async () => {
    browse(
      '<script>netflix.reactContext = {"models":{"userInfo":{"data":{"guid":"OWNERGUID000000001","userGuid":"BETHGUID0000000002"}},"serverDefs":{"data":{"BUILD_IDENTIFIER":"v1"}}}};</script>',
    );
    const opened = await netflixReader.open(
      secretFromCookies(JAR),
      'SOMEONEELSE0000004',
    );
    expect(!opened.ok && opened.reason).toBe('profile-changed');
  });
});
