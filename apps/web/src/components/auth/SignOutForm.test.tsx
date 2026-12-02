// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { USER_DISPLAY_COOKIE_NAME } from '@/auth/cookies';
import { setCookie } from '@/test/setCookie';

import SignOutForm, { afterBack } from './SignOutForm';

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('data-signing-out');
  setCookie(`${USER_DISPLAY_COOKIE_NAME}=; max-age=0; path=/`);
});

/** Submits, then Back restores the page from the bfcache */
function signOutThenBack() {
  render(
    <SignOutForm>
      <button type="submit">Sign out</button>
    </SignOutForm>,
  );
  const form = screen.getByRole('button', { name: 'Sign out' }).closest('form');
  if (!form) throw new Error('no form');
  fireEvent.submit(form);
  window.dispatchEvent(
    new PageTransitionEvent('pageshow', { persisted: true }),
  );
}

describe('SignOutForm', () => {
  it('posts to the logout route', () => {
    render(
      <SignOutForm>
        <button type="submit">Sign out</button>
      </SignOutForm>,
    );
    const form = screen
      .getByRole('button', { name: 'Sign out' })
      .closest('form');
    expect(form?.getAttribute('action')).toBe('/api/auth/logout');
    expect(form?.getAttribute('method')).toBe('post');
  });

  it('hides the private page the moment it submits', () => {
    render(
      <SignOutForm>
        <button type="submit">Sign out</button>
      </SignOutForm>,
    );
    expect(document.documentElement.hasAttribute('data-signing-out')).toBe(
      false,
    );
    const form = screen
      .getByRole('button', { name: 'Sign out' })
      .closest('form');
    if (!form) throw new Error('no form');
    fireEvent.submit(form);
    expect(document.documentElement.hasAttribute('data-signing-out')).toBe(
      true,
    );
  });

  it('Back while still signed in (the sign-out never went through) shows the page again', () => {
    setCookie(`${USER_DISPLAY_COOKIE_NAME}=someone; path=/`);
    signOutThenBack();
    expect(document.documentElement.hasAttribute('data-signing-out')).toBe(
      false,
    );
  });
});

describe('afterBack: a page Back restores after Sign out', () => {
  it('reloads when the bfcache kept it and the viewer is signed out: the old page is private', () => {
    expect(afterBack(true, '')).toBe('reload');
    expect(afterBack(true, 'other=1')).toBe('reload');
  });

  it('shows again while still signed in, or when it is a fresh load', () => {
    expect(afterBack(true, `${USER_DISPLAY_COOKIE_NAME}=someone`)).toBe('show');
    expect(afterBack(false, '')).toBe('show');
  });
});
