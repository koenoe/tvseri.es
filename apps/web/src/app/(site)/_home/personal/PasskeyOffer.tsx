'use client';

import { useCallback, useId, useState, useSyncExternalStore } from 'react';

import PasskeyAddLine from '@/components/passkeys/PasskeyAddLine';
import { usePasskeyAdd } from '@/components/passkeys/usePasskeyAdd';
import { supportsWebAuthn } from '@/components/passkeys/useWebAuthnSupport';
import Button from '@/components/ui/button/Button';
import { lockGlyph, plusGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { focusOnMount } from '@/lib/a11y/focusOnMount';
import cn from '@/lib/cn';
import {
  dismissOffer,
  isOfferDismissed,
  subscribeOfferDismissal,
} from '@/lib/passkeys/offerDismissal';
import {
  PASSKEY_ADD,
  PASSKEY_NOT_NOW,
  PASSKEY_OFFER,
} from '@/lib/passkeys/passkeyCopy';

import { PASSKEY_OFFER_BOX } from './GetStartedStep';
import HomeHint from './HomeHint';

const SHOWN_BOX = cn('flex', PASSKEY_OFFER_BOX);
/**
 * On the server (before hydration) the offer is hidden by default so a browser
 * that can't make passkeys or already clicked Not now never sees it flash; a
 * repeat visit where it was drawn carries `data-home-passkey` on `<html>`, which
 * keeps the box visible through SSR so the page never shifts.
 */
const SERVER_BOX = cn(
  'hidden [html[data-home-passkey]_&]:flex',
  PASSKEY_OFFER_BOX,
);

const SERVER_UNKNOWN = () => null;

/**
 * The quiet offer under Get started, for an account made in the last day
 * with no passkey (the server only renders it then): Add a passkey, or
 * Not now, kept on this browser for this account. Never where the browser
 * can't make one.
 */
export default function PasskeyOffer({ userId }: Readonly<{ userId: string }>) {
  const titleId = useId();
  const shown = useSyncExternalStore<boolean | null>(
    subscribeOfferDismissal,
    () => supportsWebAuthn() && !isOfferDismissed(userId),
    SERVER_UNKNOWN,
  );
  const [gone, setGone] = useState<'added' | 'not-now' | null>(null);
  const added = useCallback(() => setGone('added'), []);
  const { add, error, pending } = usePasskeyAdd(added);
  const notNow = useCallback(() => {
    setGone('not-now');
    dismissOffer(userId);
  }, [userId]);

  const hint = (
    <HomeHint passkeyOffer={Boolean(shown && !gone)} slot="get-started" />
  );

  if (gone) {
    const said =
      gone === 'added' ? PASSKEY_OFFER.added : PASSKEY_OFFER.dismissed;
    // Seen, not only read out: focus lands here as the pressed button goes,
    // and a focus ring needs something on screen to draw round (WCAG 2.4.7)
    return (
      <>
        {hint}
        <p
          className="text-body-sm text-white/60"
          ref={focusOnMount}
          role="status"
          tabIndex={-1}
        >
          {said}
        </p>
      </>
    );
  }
  if (shown === false) {
    return hint;
  }
  const boxClass = shown === null ? SERVER_BOX : SHOWN_BOX;
  return (
    <>
      {hint}
      <section aria-labelledby={titleId} className={boxClass}>
        <Icon className="shrink-0 text-white/80" glyph={lockGlyph} size={20} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <b className="text-body font-semibold text-white" id={titleId}>
            {PASSKEY_OFFER.title}
          </b>
          <PasskeyAddLine
            className="text-body-sm text-white/60"
            error={error}
            idle={PASSKEY_OFFER.body}
          />
        </span>
        <span className="flex shrink-0 gap-2 max-md:w-full max-md:justify-end">
          <Button onClick={notNow} variant="quiet">
            {PASSKEY_NOT_NOW}
          </Button>
          <Button
            aria-label={PASSKEY_ADD.title}
            icon={plusGlyph}
            onClick={add}
            pending={pending}
            variant="tonal"
          >
            {PASSKEY_ADD.action}
          </Button>
        </span>
      </section>
    </>
  );
}
