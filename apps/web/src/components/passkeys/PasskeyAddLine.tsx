'use client';

import { usePathname } from 'next/navigation';

import { freshLoginHref } from '@/auth/loginHref';
import { textLinkStyles } from '@/components/ui/button/buttonStyles';
import type { PasskeyError } from '@/lib/account/passkeys';
import cn from '@/lib/cn';
import {
  PASSKEY_REAUTH_ACTION,
  passkeyErrorText,
} from '@/lib/passkeys/passkeyCopy';

/** The size of the line round it */
const LINK = textLinkStyles({ className: 'text-[1em]' });

type Props = Readonly<{
  className?: string;
  /** The last add's failure; null shows `idle` */
  error: PasskeyError | null;
  id?: string;
  idle: string;
}>;

/**
 * Add a passkey's line, in Settings and in the offer after sign-up: what
 * the add is, or why the last one failed. A live region, so a failure is
 * read out where it happened. When the sign-in is too old to add one
 * (`reauth-required`), it links to a fresh sign-in that comes back here.
 */
export default function PasskeyAddLine({ className, error, id, idle }: Props) {
  const pathname = usePathname();
  const classes = cn(className, error && 'text-danger');
  const line = error ? passkeyErrorText('add', error) : idle;
  const reauth =
    error === 'reauth-required' ? (
      <>
        {' '}
        <a className={LINK} href={freshLoginHref(pathname)}>
          {PASSKEY_REAUTH_ACTION}
        </a>
      </>
    ) : null;
  return (
    <span aria-live="polite" className={classes} id={id}>
      {line}
      {reauth}
    </span>
  );
}
