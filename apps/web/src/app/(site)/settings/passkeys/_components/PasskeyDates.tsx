'use client';

import LocalMoment from '@/components/connections/LocalMoment';
import { PASSKEY_DATES } from '@/lib/passkeys/passkeyCopy';

const ADDED = `${PASSKEY_DATES.added} `;
const LAST_USED = `${PASSKEY_DATES.lastUsed} `;

/**
 * "Added Nov 3 · Last used yesterday": days in the viewer's own zone, so
 * the browser fills them in (`LocalMoment`)
 */
export default function PasskeyDates({
  createdAt,
  lastUsedAt,
}: Readonly<{ createdAt: string; lastUsedAt: string | null }>) {
  const added = Date.parse(createdAt);
  const used = lastUsedAt === null ? null : Date.parse(lastUsedAt);
  return (
    <>
      <LocalMoment at={added} prefix={ADDED} style="day" />
      {' · '}
      {used === null ? (
        PASSKEY_DATES.unused
      ) : (
        <LocalMoment at={used} prefix={LAST_USED} style="day" />
      )}
    </>
  );
}
