import { describe, expect, it } from 'vitest';

import { createReviewCode } from './reviewCode';

const ADDRESS = 'appreview@example.com';
const live = createReviewCode({
  address: ADDRESS,
  code: '246810',
  production: true,
});

describe('the App Review code', () => {
  it('is the code for the review address on the iOS app’s sign-in in production', () => {
    expect(live({ email: ADDRESS }, 'ios')).toBe('246810');
    // The provider's own claim key is trimmed and lower-cased the same way
    expect(live({ email: ' AppReview@Example.com ' }, 'ios')).toBe('246810');
  });

  it.each([
    ['another address', { email: 'ana@example.com' }, 'ios'],
    ['the website’s sign-in', { email: ADDRESS }, 'website'],
    ['the dashboard’s sign-in', { email: ADDRESS }, 'dashboard'],
    ['no client', { email: ADDRESS }, undefined],
    ['no address', {}, 'ios'],
  ])('is no code for %s', (_, claims, clientID) => {
    expect(live(claims, clientID)).toBeUndefined();
  });

  it('is off outside production', () => {
    const preview = createReviewCode({
      address: ADDRESS,
      code: '246810',
      production: false,
    });
    expect(preview({ email: ADDRESS }, 'ios')).toBeUndefined();
  });

  it.each([
    ['the secret’s placeholder', 'off'],
    ['an empty value', ''],
    ['five digits', '24681'],
    ['seven digits', '2468101'],
    ['digits with a space', '246 810'],
  ])('is off with %s as the code', (_, code) => {
    const hook = createReviewCode({ address: ADDRESS, code, production: true });
    expect(hook({ email: ADDRESS }, 'ios')).toBeUndefined();
  });
});
