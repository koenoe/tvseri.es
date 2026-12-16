'use client';

import { useCallback, useId, useState, useSyncExternalStore } from 'react';

import PasskeyAddLine from '@/components/passkeys/PasskeyAddLine';
import { usePasskeyAdd } from '@/components/passkeys/usePasskeyAdd';
import { supportsWebAuthn } from '@/components/passkeys/useWebAuthnSupport';
import Button from '@/components/ui/button/Button';
import { lockGlyph, plusGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { focusOnMount } from '@/lib/a11y/focusOnMount';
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

const BOX =
  'flex items-center gap-4 rounded-16 bg-black/22 px-6 py-4 max-md:flex-wrap';

/**
 * Not in the server's HTML nor the hydration pass: only the browser knows
 * whether it can make a passkey and whether Not now was said here, so the
 * offer is only ever added, never drawn and then taken away.
 */
const HIDDEN_ON_SERVER = () => false;

/**
 * The quiet offer on Home for an account made in the last day with no passkey
 * once setup is closed (the server only renders it then): Add a passkey, or
 * Not now, kept on this browser for this account. Never where the browser
 * can't make one.
 */
export default function PasskeyOffer({ userId }: Readonly<{ userId: string }>) {
  const titleId = useId();
  const shown = useSyncExternalStore(
    subscribeOfferDismissal,
    () => supportsWebAuthn() && !isOfferDismissed(userId),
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
    // Seen, not only read out: focus lands here as the pressed button goes,
    // and a focus ring needs something on screen to draw round (WCAG 2.4.7)
    return (
      <p
        className="text-body-sm text-white/60"
        ref={focusOnMount}
        role="status"
        tabIndex={-1}
      >
        {said}
      </p>
    );
  }
  if (!shown) {
    return null;
  }
  return (
    <section aria-labelledby={titleId} className={BOX}>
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
  );
}
