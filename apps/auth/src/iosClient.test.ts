import { describe, expect, it } from 'vitest';

import { createReviewCode } from './lib/reviewCode';
import { browser, ORIGIN } from './testing/browser';
import { authorizeUrl, createTestApp } from './testing/testApp';

/**
 * The iOS app's sign-in: email code only, enforced on the server; ways out
 * that end the app's sign-in sheet; the App Review code. The website's
 * pages stay as they are.
 */

const IOS_CALLBACK = `${ORIGIN}/sign-in/ios`;
const NOT_NOW = 'https://www.example.com/sign-in/ios?error=access_denied';
const REVIEW = 'appreview@example.com';

const iosAuthorize = (extra: Readonly<Record<string, string>> = {}) =>
  authorizeUrl(ORIGIN, {
    client_id: 'ios',
    redirect_uri: IOS_CALLBACK,
    ...extra,
  });

const setup = () => {
  const test = createTestApp({
    failFor: (email) => email.startsWith('down@'),
    fixedCode: createReviewCode({
      address: REVIEW,
      code: '246810',
      production: true,
    }),
  });
  return { ...test, b: browser(test.app) };
};

const requestCode = (
  b: ReturnType<typeof browser>,
  email = 'ana@example.com',
) => b.post('/code/authorize', { action: 'request', email, verify_email: '' });

describe('the iOS app’s start page', () => {
  it('offers only the email code, with Not now ending the sheet and no logo link', async () => {
    const { b } = setup();
    const res = await b.get(iosAuthorize());
    const html = await res.text();

    expect(res.status).toBe(200);
    expect(html).toContain('action="/code/authorize"');
    expect(html).not.toContain('Google');
    expect(html).not.toContain('href="/google/authorize"');
    expect(html).toContain(`class="a-nn" href="${NOT_NOW}"`);
    expect(html).not.toContain('href="https://www.example.com"');
  });

  it('refuses /authorize with provider=google', async () => {
    const { b } = setup();
    const res = await b.get(iosAuthorize({ provider: 'google' }));
    expect(res.status).toBe(400);
  });

  it('refuses Google opened directly: access_denied to the app’s callback, before Google', async () => {
    const { b } = setup();
    await b.get(iosAuthorize());
    const res = await b.get('/google/authorize');

    expect(res.status).toBe(302);
    const location = new URL(res.headers.get('location') ?? '');
    expect(`${location.origin}${location.pathname}`).toBe(IOS_CALLBACK);
    expect(location.searchParams.get('error')).toBe('access_denied');
  });
});

describe('the iOS app’s email code', () => {
  it('signs in to the app’s callback, with the native way out on the code page', async () => {
    const { b, lastCode } = setup();
    await b.get(iosAuthorize());
    const codePage = await (await requestCode(b)).text();
    expect(codePage).toContain(`class="a-nn" href="${NOT_NOW}"`);

    const res = await b.post('/code/authorize', {
      action: 'verify',
      code: lastCode('ana@example.com') ?? '',
    });
    expect(res.status).toBe(302);
    const location = new URL(res.headers.get('location') ?? '');
    expect(`${location.origin}${location.pathname}`).toBe(IOS_CALLBACK);
    expect(location.searchParams.get('code')).toBeTruthy();
  });

  it('says when email works again, without offering Google, when the email could not be sent', async () => {
    const { b } = setup();
    await b.get(iosAuthorize());
    const html = await (await requestCode(b, 'down@example.com')).text();

    expect(html).toContain('Email codes are unavailable right now.');
    expect(html).toContain('Try again later.');
    expect(html).not.toContain('Google');
  });

  it('“Change” goes back to a start page without Google', async () => {
    const { b } = setup();
    await b.get(iosAuthorize());
    await requestCode(b);
    const html = await (
      await b.post('/code/authorize', {
        action: 'change',
        email: 'ana@example.com',
      })
    ).text();

    expect(html).toContain('value="ana@example.com"');
    expect(html).not.toContain('Google');
    expect(html).toContain(`href="${NOT_NOW}"`);
  });

  it('shows the lost state with ways back to the app', async () => {
    const { b } = setup();
    await b.get(iosAuthorize());
    b.jar.delete('authorization');
    const html = await (await b.get('/code/authorize')).text();

    expect(html).toContain('Sign-in expired');
    expect(html).toContain(
      'href="https://www.example.com/sign-in/ios?error=login_required"',
    );
    expect(html).toContain(`href="${NOT_NOW}"`);
    expect(html).not.toContain('/api/auth/login');
  });
});

describe('the website after an app sign-in in the same browser', () => {
  it('draws its pages as before: Google, Not now and the logo to the site', async () => {
    const { b } = setup();
    await b.get(iosAuthorize());
    const html = await (await b.get(authorizeUrl(ORIGIN))).text();

    expect(html).toContain('href="/google/authorize"');
    expect(html).toContain('class="a-nn" href="https://www.example.com"');
    expect(html).toContain(
      '<a aria-label="tvseri.es home" class="a-logo" href="https://www.example.com">',
    );
    expect(b.jar.has('tvs_client')).toBe(false);

    const codePage = await (await requestCode(b)).text();
    expect(codePage).toContain('class="a-nn" href="https://www.example.com"');
  });

  it('keeps Google refused for the app even with a forged website hint', async () => {
    const { b } = setup();
    await b.get(iosAuthorize());
    b.jar.set('tvs_client', 'website');
    const res = await b.get('/google/authorize');
    expect(new URL(res.headers.get('location') ?? '').pathname).toBe(
      '/sign-in/ios',
    );
  });
});

describe('after the app’s sign-in', () => {
  it('drops the hint, so a later lost page in this browser is the website’s', async () => {
    const { b, lastCode } = setup();
    await b.get(iosAuthorize());
    await requestCode(b);
    await b.post('/code/authorize', {
      action: 'verify',
      code: lastCode('ana@example.com') ?? '',
    });
    expect(b.jar.has('tvs_client')).toBe(false);

    const html = await (await b.get('/code/authorize')).text();
    expect(html).toContain('href="https://www.example.com/api/auth/login"');
  });
});

describe('the App Review code', () => {
  it('signs the review address in to the app with the fixed code, sending nothing', async () => {
    const { b, mail } = setup();
    await b.get(iosAuthorize());
    const codePage = await requestCode(b, REVIEW);
    expect(codePage.status).toBe(200);
    expect(mail).toHaveLength(0);

    const res = await b.post('/code/authorize', {
      action: 'verify',
      code: '246810',
    });
    expect(res.status).toBe(302);
    expect(new URL(res.headers.get('location') ?? '').pathname).toBe(
      '/sign-in/ios',
    );
  });

  it('is an ordinary sent code for the review address on the website', async () => {
    const { b, lastCode, mail } = setup();
    await b.get(authorizeUrl(ORIGIN));
    await requestCode(b, REVIEW);
    expect(mail).toHaveLength(1);

    // The sent code is random; the fixed one is just a guess here
    const guess = lastCode(REVIEW) === '246810' ? '135791' : '246810';
    const wrong = await b.post('/code/authorize', {
      action: 'verify',
      code: guess,
    });
    expect(wrong.status).toBe(200);
    expect(await wrong.text()).toContain('That code isn’t right');
  });

  it('can’t be used by a website sign-in started in the same browser since', async () => {
    const { b } = setup();
    await b.get(iosAuthorize());
    await requestCode(b, REVIEW);
    await b.get(authorizeUrl(ORIGIN));

    const res = await b.post('/code/authorize', {
      action: 'verify',
      code: '246810',
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });

  it('is an ordinary sent code for another address on the app', async () => {
    const { b, mail } = setup();
    await b.get(iosAuthorize());
    await requestCode(b, 'ana@example.com');
    expect(mail).toHaveLength(1);
  });
});
