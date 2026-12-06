import { describe, expect, it } from 'vitest';

import { createReviewCode } from './reviewCode';

const ADDRESS = 'reviewer@example.com';
const live = createReviewCode({
  production: true,
  value: `${ADDRESS}:246810`,
});

describe('the App Review code', () => {
  it('is the code for the review address on the iOS app’s sign-in in production', () => {
    expect(live({ email: ADDRESS }, 'ios')).toBe('246810');
    // The provider's own claim key is trimmed and lower-cased the same way
    expect(live({ email: ' Reviewer@Example.com ' }, 'ios')).toBe('246810');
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
      production: false,
      value: `${ADDRESS}:246810`,
    });
    expect(preview({ email: ADDRESS }, 'ios')).toBeUndefined();
  });

  it.each([
    ['the secret’s placeholder', 'off'],
    ['an empty value', ''],
    ['a code without an address', '246810'],
    ['an address without a code', ADDRESS],
    ['five digits', `${ADDRESS}:24681`],
    ['seven digits', `${ADDRESS}:2468101`],
    ['digits with a space', `${ADDRESS}:246 810`],
    ['no @ in the address', 'reviewer.example.com:246810'],
    ['a space in the address', 'review er@example.com:246810'],
    ['a second colon', `${ADDRESS}:246810:1`],
  ])('is off with %s as the value', (_, value) => {
    const hook = createReviewCode({ production: true, value });
    expect(hook({ email: ADDRESS }, 'ios')).toBeUndefined();
    expect(hook({ email: value }, 'ios')).toBeUndefined();
  });
});
