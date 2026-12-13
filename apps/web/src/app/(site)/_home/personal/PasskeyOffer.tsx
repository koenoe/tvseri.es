'use client';

import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useCallback, useId, useState, useSyncExternalStore } from 'react';

import { usePasskeyAdd } from '@/components/passkeys/usePasskeyAdd';
import Button from '@/components/ui/button/Button';
import { lockGlyph, plusGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import {
  dismissOffer,
  isOfferDismissed,
  subscribeOfferDismissal,
} from '@/lib/passkeys/offerDismissal';
import { PASSKEY_OFFER } from '@/lib/passkeys/passkeyCopy';

import { STEP_SURFACE } from './GetStartedStep';

const BOX = cn(
  'flex items-center gap-4 px-6 py-4 max-md:flex-wrap',
  STEP_SURFACE,
);

/**
 * Not in the server's HTML nor the hydration pass: only the browser knows
 * whether it can make a passkey and whether Not now was said here, so the
 * offer is only ever added, never drawn and then taken away
 */
const HIDDEN_ON_SERVER = () => false;

/** Where focus lands when the offer goes: the line that says where it went */
const focusOnMount = (element: HTMLParagraphElement | null) => {
  element?.focus();
};

/**
 * The quiet offer under Get started, for an account made in the last day
 * with no passkey (the server only renders it then): Add a passkey, or
 * Not now, kept on this browser for this account. Never where the browser
 * can't make one.
 */
export default function PasskeyOffer({ userId }: Readonly<{ userId: string }>) {
  const titleId = useId();
  const shown = useSyncExternalStore(
    subscribeOfferDismissal,
    () => browserSupportsWebAuthn() && !isOfferDismissed(userId),
    HIDDEN_ON_SERVER,
  );
  const [gone, setGone] = useState<'added' | 'not-now' | null>(null);
  const added = useCallback(() => setGone('added'), []);
  const { add, error, pending } = usePasskeyAdd(added);
  const notNow = useCallback(() => {
    setGone('not-now');
    dismissOffer(userId);
  }, [userId]);

  if (gone) {
    const said =
      gone === 'added' ? PASSKEY_OFFER.added : PASSKEY_OFFER.dismissed;
    return (
      <p className="sr-only" ref={focusOnMount} role="status" tabIndex={-1}>
        {said}
      </p>
    );
  }
  if (!shown) {
    return null;
  }
  const line = error ?? PASSKEY_OFFER.body;
  const lineClasses = cn(
    'text-body-sm',
    error ? 'text-danger' : 'text-white/60',
  );
  return (
    <section aria-labelledby={titleId} className={BOX}>
      <Icon className="shrink-0 text-white/80" glyph={lockGlyph} size={20} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <b className="text-body font-semibold text-white" id={titleId}>
          {PASSKEY_OFFER.title}
        </b>
        <span aria-live="polite" className={lineClasses}>
          {line}
        </span>
      </span>
      <span className="flex shrink-0 gap-2 max-md:w-full max-md:justify-end">
        <Button onClick={notNow} variant="quiet">
          Not now
        </Button>
        <Button
          aria-label={PASSKEY_OFFER.title}
          icon={plusGlyph}
          onClick={add}
          pending={pending}
          variant="tonal"
        >
          Add
        </Button>
      </span>
    </section>
  );
}
