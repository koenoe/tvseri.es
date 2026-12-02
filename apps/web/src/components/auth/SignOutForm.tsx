'use client';

import type { FormEvent, ReactNode } from 'react';

import { readDisplayUsername } from '@/auth/displayUsername';

/**
 * A page Back restores after Sign out (`persisted`: from the bfcache, as
 * it was): signed out (no display cookie), that copy is the private page,
 * so it reloads, still hidden; otherwise the sign-out never went through
 * and the page shows again.
 */
export function afterBack(persisted: boolean, cookie: string) {
  return persisted && !readDisplayUsername(cookie) ? 'reload' : 'show';
}

function hidePage(_event: FormEvent<HTMLFormElement>) {
  // The browser keeps the old page painted until the next one paints; a
  // private page must not stay readable while that loads (globals.css).
  const root = document.documentElement;
  root.setAttribute('data-signing-out', '');
  // Back from the next page may restore this one from the bfcache
  window.addEventListener(
    'pageshow',
    (event) => {
      if (afterBack(event.persisted, document.cookie) === 'reload') {
        window.location.reload();
        return;
      }
      root.removeAttribute('data-signing-out');
    },
    { once: true },
  );
}

/**
 * The one Sign out: a plain form post to the logout route (works without
 * JS), which hides the page as it submits.
 */
export default function SignOutForm({
  children,
  className,
}: Readonly<{ children: ReactNode; className?: string }>) {
  return (
    <form
      action="/api/auth/logout"
      className={className}
      method="post"
      onSubmit={hidePage}
    >
      {children}
    </form>
  );
}
