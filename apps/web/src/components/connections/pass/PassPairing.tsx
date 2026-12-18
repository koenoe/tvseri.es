'use client';

import type { ConnectionService } from '@tvseri.es/schemas';
import { createPortal } from 'react-dom';

import cn from '@/lib/cn';
import { RAIL_CARD_PAIRING } from '../rail/cardParts';
import ExtensionPairing from '../rail/ExtensionPairing';
import { useRailPairingTarget } from '../rail/RailPairing';
import ServicePairingBody from '../ServicePairingBody';
import type usePairing from '../usePairing';

type Pairing = ReturnType<typeof usePairing>;

/** The pairing body's parts stand 16 apart, a gap it leaves to its card */
const BODY_CARD = cn(RAIL_CARD_PAIRING, 'flex flex-col gap-4');

/**
 * What the card says, once: the confirm block and an expired code's strike
 * are drawn, and the extension's refusal (in the popup's words) is new
 */
const spokenOf = ({
  code,
  expired,
  notice,
}: Pick<Pairing, 'code' | 'expired' | 'notice'>): string | null => {
  if (code === null) {
    return null;
  }
  if (expired) {
    return 'Code expired. Get a new code.';
  }
  return notice ?? 'Confirm in the extension, top right of Chrome';
};

/**
 * A code out with the extension, in the rail above its card
 * (`passes-spec` §1.6): confirm in the extension, or go back to it. A code
 * that ran out, or a link the extension refused, keeps the shipped pairing
 * body (Get a new code, the popup's reason). Without a rail (the
 * welcome) the same card draws in place, under the row.
 */
export default function PassPairing({
  inPlace = false,
  name,
  pairing,
  service,
}: Readonly<{
  /** Drawn where it stands: an opened pass's first block, as the rail is gone */
  inPlace?: boolean;
  name: string;
  pairing: Pairing;
  service: ConnectionService;
}>) {
  const rail = useRailPairingTarget();
  const target = inPlace ? null : rail;
  const { code } = pairing;
  // Always in place, empty without a code, so each change is announced:
  // the card it speaks for mounts, and swaps, with its words already in.
  // Last, after the row or the card in place: in a list of rows
  // (`SERVICE_ROWS`) the hairline goes on the next row, never on the first
  const spoken = (
    <p aria-live="polite" className="sr-only">
      {spokenOf(pairing)}
    </p>
  );
  return (
    <>
      {code === null ? null : (
        <PairingCard
          code={code}
          name={name}
          pairing={pairing}
          service={service}
          target={target}
        />
      )}
      {spoken}
    </>
  );
}

/** The card itself: in the rail's slot where the page has one, else in place */
function PairingCard({
  code,
  name,
  pairing,
  service,
  target,
}: Readonly<{
  code: string;
  name: string;
  pairing: Pairing;
  service: ConnectionService;
  target: HTMLElement | null;
}>) {
  const label = `Connect ${name}`;
  const card =
    pairing.expired || pairing.notice !== null ? (
      <section aria-label={label} className={BODY_CARD}>
        <ServicePairingBody
          code={code}
          confirming={pairing.confirming}
          countdown={pairing.countdown}
          expired={pairing.expired}
          notice={pairing.notice}
          onCancel={pairing.cancel}
          onRenew={pairing.connect}
          onReopen={pairing.reopen}
        />
      </section>
    ) : (
      <ExtensionPairing
        code={code}
        name={name}
        onCancel={pairing.cancel}
        onOpen={pairing.reopen}
        service={service}
      />
    );
  return target === null ? card : createPortal(card, target);
}
