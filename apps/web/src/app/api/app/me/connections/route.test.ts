import type { ConnectionSummary } from '@tvseri.es/schemas';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  answerApiReads,
  appRequest,
  useStubApi,
  verifyStubToken,
} from '../../_lib/testing/appCall';
import { expectContract } from '../../_lib/testing/contract';

const authClient = vi.hoisted(() => ({ verify: vi.fn() }));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));
vi.mock('next/cache', () => ({
  cacheLife: () => undefined,
  cacheTag: () => undefined,
}));

const { GET } = await import('./route');

beforeEach(async () => {
  await useStubApi();
  authClient.verify.mockImplementation(verifyStubToken);
});

const read = () => GET(appRequest('/me/connections'), undefined);

const LAST_SYNC = Date.UTC(2026, 10, 11, 21, 14);

/** The API's one list of the viewer's links; every read it answers counted */
const answerLinks = (connections: ReadonlyArray<ConnectionSummary>) => {
  const asked: string[] = [];
  answerApiReads([/^\/me\/connections(\/.*)?$/], ({ pathname }) => {
    asked.push(pathname);
    return pathname === '/me/connections'
      ? Response.json({ connections })
      : Response.json({ error: 'not asked' }, { status: 500 });
  });
  return asked;
};

const netflix = (
  overrides: Partial<ConnectionSummary> = {},
): ConnectionSummary => ({
  lastSyncedAt: LAST_SYNC,
  profileName: 'Robin',
  service: 'netflix',
  status: 'ok',
  sync: null,
  unresolvedCount: 0,
  ...overrides,
});

describe('GET /api/app/me/connections', () => {
  it('words every card from one read of the viewer’s links', async () => {
    const asked = answerLinks([]);
    const res = await read();
    expect(res.status).toBe(200);
    expect(asked).toEqual(['/me/connections']);
    const body = await res.json();
    expect(body.summary).toBeNull();
    expect(body.opens).toBeNull();
    const card = body.cards.find(({ id }: { id: string }) => id === 'netflix');
    expect(card).toMatchObject({
      connect: 'Connect',
      pill: null,
      state: 'none',
      status: { at: null, strong: false, text: 'Not connected' },
    });
    expect(card.steps.at(1)).toBe(
      'Switch to the profile whose history you want here, then press Done.',
    );
    // Connect's sign-in rides on the card: no code, as the app is signed in
    expect(card.signIn).toMatchObject({
      cookieDomain: 'netflix.com',
      sessionCookie: 'NetflixId',
      userAgent: expect.stringMatching(/Macintosh/),
      words: { title: 'Connect Netflix' },
    });
    expect(body.words.done).toBe('Done');
    await expectContract('connections', 'none', body);
  });

  it('says the extension connects Disney+, with no Connect and no sign-in, as the web without it', async () => {
    answerLinks([]);
    const body = await (await read()).json();
    const card = body.cards.find(({ id }: { id: string }) => id === 'disney');
    expect(card).toMatchObject({
      connect: null,
      note: 'Disney+ connects through the tvseri.es extension for Chrome on a computer.',
      pill: { tone: 'unavailable', word: 'Unavailable' },
      signIn: null,
      state: 'none',
      steps: [],
    });
  });

  it('shows a Disney+ link the extension made as any other, with Disconnect and no Connect again', async () => {
    answerLinks([
      netflix({ profileName: null, service: 'disney', status: 'signed-out' }),
    ]);
    const body = await (await read()).json();
    const card = body.cards.find(({ id }: { id: string }) => id === 'disney');
    expect(card).toMatchObject({
      connect: null,
      note: null,
      signIn: null,
      state: 'signed-out',
    });
    expect(card.reconnect).toContain('through the extension');
    await expectContract('connections', 'disney-extension', body);
  });

  it('shows a live link with its profile, the last sync’s moment and the brand’s pill', async () => {
    answerLinks([netflix()]);
    const body = await (await read()).json();
    expect(body.summary).toBe('Netflix connected');
    expect(body.cards[0]).toMatchObject({
      colours: { pill: { fill: '#e50914', ink: '#ffffff' } },
      connect: null,
      id: 'netflix',
      pill: { tone: 'connected', word: 'Connected' },
      profile: { name: 'Robin', title: 'Netflix profile' },
      state: 'on',
      status: {
        at: LAST_SYNC,
        strong: true,
        text: 'Syncing · Robin · last sync ',
      },
      steps: [],
    });
    await expectContract('connections', 'linked', body);
  });

  it('opens a link the service signed out, first, asking to connect again', async () => {
    answerLinks([netflix({ status: 'signed-out' })]);
    const body = await (await read()).json();
    expect(body.opens).toBe('netflix');
    expect(body.cards[0]).toMatchObject({
      connect: 'Connect again',
      id: 'netflix',
      pill: { tone: 'warning', word: 'Needs you' },
      state: 'signed-out',
    });
    expect(body.cards[0].reconnect).toContain('Press Connect again');
    await expectContract('connections', 'signed-out', body);
  });

  it('words the cards for a member the API can’t find, as with no services of theirs', async () => {
    answerLinks([netflix()]);
    const res = await GET(
      appRequest('/me/connections', { viewer: '01STUBNOBODY00000000000000' }),
      undefined,
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cards[0]).toMatchObject({ id: 'netflix', state: 'on' });
  });

  it('fails the read when the API doesn’t answer, rather than call a card not connected', async () => {
    answerApiReads(['/me/connections'], () =>
      Response.json({ message: 'down' }, { status: 503 }),
    );
    const res = await read();
    expect(res.status).toBe(502);
  });
});
