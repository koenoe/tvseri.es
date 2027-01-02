import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { decryptToken } from '@/auth/crypto';
import { fakeCookieStore, lastWrite } from '@/auth/testing/fakeCookieStore';

import { GET } from './route';

vi.mock('next/headers', async () => {
  const { fakeCookieStore } = await import('@/auth/testing/fakeCookieStore');
  return { cookies: async () => fakeCookieStore };
});

const authClient = vi.hoisted(() => ({
  authorize: vi.fn(),
  exchange: vi.fn(),
}));
vi.mock('@/auth/client', () => ({ getAuthClient: () => authClient }));

const me = vi.hoisted(() => ({ checkUser: vi.fn() }));
vi.mock('@/auth/me', () => me);

const welcome = vi.hoisted(() => ({ stampWelcomeFor: vi.fn() }));
vi.mock('@/lib/welcome/account', () => welcome);

const STARTED_AT = Date.parse('2026-11-13T10:00:00Z');
const LOGIN = JSON.stringify({
  returnTo: '/u/avery',
  startedAt: STARTED_AT,
  state: 'state-1',
  verifier: 'verifier-1',
});

const signedIn = (createdAt: string, welcomeSeenAt?: number) => ({
  kind: 'user' as const,
  user: {
    createdAt,
    id: 'user-1',
    role: 'user',
    username: 'avery',
    welcomeSeenAt,
  },
});

const callback = (query: string) =>
  GET(new NextRequest(`https://www.tvseri.es/api/auth/callback${query}`));

describe('GET /api/auth/callback', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SITE_URL', 'https://www.tvseri.es');
    vi.stubEnv('SECRET_KEY', 'test-secret');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fakeCookieStore.reset({ __tvseries_login: LOGIN, __tvseries_user: 'old' });
    authClient.exchange.mockResolvedValue({
      err: false,
      tokens: { access: 'access-1', expiresIn: 3600, refresh: 'refresh-1' },
    });
    authClient.authorize.mockResolvedValue({
      challenge: { state: 'state-2', verifier: 'verifier-2' },
      url: 'https://auth.tvseri.es/authorize?client_id=website&state=state-2',
    });
    // A returning person: the account is a year older than this login
    me.checkUser.mockResolvedValue(signedIn('2025-11-13T10:00:00Z'));
    welcome.stampWelcomeFor.mockResolvedValue({});
  });

  it('creates the session and returns to where the login started', async () => {
    const res = await callback('?code=code-1&state=state-1');

    expect(authClient.exchange).toHaveBeenCalledWith(
      'code-1',
      'https://www.tvseri.es/api/auth/callback',
      'verifier-1',
    );
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/u/avery#web');
    const session = lastWrite('__tvseries_session');
    expect(await decryptToken(session?.value ?? '')).toMatchObject({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
    });
    // The header's display cookie comes from the same /me (one per sign-in)
    expect(me.checkUser).toHaveBeenCalledWith('access-1');
    expect(lastWrite('__tvseries_user')?.value).toBe('avery');
    // Unreadable to scripts and never sent on cross-site requests
    expect(session?.options).toMatchObject({
      httpOnly: true,
      path: '/',
      sameSite: 'lax',
    });
    expect(lastWrite('__tvseries_login')?.value).toBe('');
    expect(lastWrite('__tvseries_welcome')).toBeUndefined();
  });

  it('sends a sign-in that created the account to the welcome, once: it is stamped seen there', async () => {
    me.checkUser.mockResolvedValue(signedIn('2026-11-13T10:00:42Z'));

    const res = await callback('?code=code-1&state=state-1');

    // the page the login started on waits until Done or Set up later
    expect(res.headers.get('location')).toBe('/welcome?next=%2Fu%2Favery');
    expect(welcome.stampWelcomeFor).toHaveBeenCalledWith(
      { accessToken: 'access-1' },
      { seen: true },
    );
    // the pre-paint hint that this browser's viewer has nothing yet
    const hint = lastWrite('__tvseries_welcome');
    expect(hint?.value).toBe('1');
    expect(hint?.options).toMatchObject({ httpOnly: false, path: '/' });
  });

  it('still shows the welcome when its stamp fails', async () => {
    me.checkUser.mockResolvedValue(signedIn('2026-11-13T10:00:42Z'));
    welcome.stampWelcomeFor.mockRejectedValue(new Error('down'));

    const res = await callback('?code=code-1&state=state-1');

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/welcome?next=%2Fu%2Favery');
  });

  it('never sends a new account to the welcome again once a client showed it', async () => {
    me.checkUser.mockResolvedValue(
      signedIn('2026-11-13T10:00:42Z', Date.parse('2026-11-13T10:00:50Z')),
    );

    const res = await callback('?code=code-1&state=state-1');

    expect(res.headers.get('location')).toBe('/u/avery#web');
    expect(welcome.stampWelcomeFor).not.toHaveBeenCalled();
  });

  it('a returning member goes back where the login started, no welcome', async () => {
    const res = await callback('?code=code-1&state=state-1');

    expect(res.headers.get('location')).toBe('/u/avery#web');
    expect(welcome.stampWelcomeFor).not.toHaveBeenCalled();
  });

  it('still signs in when /me fails: no welcome, the proxy fills the header in later', async () => {
    me.checkUser.mockResolvedValue({ kind: 'unknown' });

    const res = await callback('?code=code-1&state=state-1');

    expect(res.headers.get('location')).toBe('/u/avery#web');
    expect(lastWrite('__tvseries_session')?.value).toBeTruthy();
    expect(lastWrite('__tvseries_welcome')).toBeUndefined();
    // The display cookie left by another account goes with the old session
    expect(lastWrite('__tvseries_user')?.value).toBe('');
  });

  it.each([
    [
      'cancelled at Google',
      'access_denied',
      'Google said no',
      'google_cancelled',
    ],
    [
      'a Google account without a verified email',
      'access_denied',
      'Your Google account has no verified email address',
      'google_unverified',
    ],
    ['cancelled at Apple', 'user_cancelled_authorize', '', 'apple_cancelled'],
    [
      'Sign in with Apple could not finish',
      'access_denied',
      'Sign in with Apple could not finish',
      'apple_refused',
    ],
    [
      'the account is being deleted',
      'access_denied',
      'This account is being deleted',
      'account_deleting',
    ],
  ])(
    'restarts the login with a notice when %s, keeping the return path',
    async (_case, error, description, notice) => {
      // OpenAuth's error redirect carries no state
      const res = await callback(
        `?error=${error}&error_description=${encodeURIComponent(description)}`,
      );

      expect(res.status).toBe(302);
      const location = new URL(res.headers.get('location') ?? '');
      expect(location.origin).toBe('https://auth.tvseri.es');
      expect(location.searchParams.get('notice')).toBe(notice);
      expect(authClient.exchange).not.toHaveBeenCalled();
      const login = JSON.parse(lastWrite('__tvseries_login')?.value ?? '{}');
      expect(login).toMatchObject({ returnTo: '/u/avery', state: 'state-2' });
    },
  );

  it('sends the visitor home when the state is not this browser’s login', async () => {
    const res = await callback('?code=code-1&state=other-tab');

    expect(res.headers.get('location')).toBe('/');
    expect(authClient.exchange).not.toHaveBeenCalled();
    expect(lastWrite('__tvseries_login')?.value).toBe('');
    expect(lastWrite('__tvseries_session')).toBeUndefined();
  });

  it('never exchanges a code this browser did not ask for (no login cookie)', async () => {
    fakeCookieStore.reset({});

    const res = await callback('?code=code-1&state=state-1');

    expect(res.headers.get('location')).toBe('/');
    expect(authClient.exchange).not.toHaveBeenCalled();
    expect(lastWrite('__tvseries_session')).toBeUndefined();
  });

  it.each([
    '?error=server_error&error_description=Something%20went%20wrong',
    '?error=invalid_request',
    '?state=state-1',
  ])('sends %s to the “Sign-in broke” page, never JSON', async (query) => {
    const res = await callback(query);

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe(
      '/sign-in/error?returnTo=%2Fu%2Favery',
    );
    expect(res.headers.get('content-type')).toBeNull();
    expect(lastWrite('__tvseries_login')?.value).toBe('');
  });

  it('sends a refused code to the “Sign-in broke” page', async () => {
    authClient.exchange.mockResolvedValue({ err: new Error('invalid_grant') });

    const res = await callback('?code=code-1&state=state-1');

    expect(res.headers.get('location')).toBe(
      '/sign-in/error?returnTo=%2Fu%2Favery',
    );
    expect(lastWrite('__tvseries_session')).toBeUndefined();
  });

  it('sends an unreachable auth server to the “Sign-in broke” page', async () => {
    authClient.exchange.mockRejectedValue(new Error('503'));

    const res = await callback('?code=code-1&state=state-1');

    expect(res.headers.get('location')).toBe(
      '/sign-in/error?returnTo=%2Fu%2Favery',
    );
  });

  it('keeps the error page plain when the login was going home', async () => {
    fakeCookieStore.reset({});

    const res = await callback('?error=server_error');

    expect(res.headers.get('location')).toBe('/sign-in/error');
  });
});
