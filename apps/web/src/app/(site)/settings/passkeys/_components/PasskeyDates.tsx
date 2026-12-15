'use client';

import LocalMoment from '@/components/connections/LocalMoment';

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
      <LocalMoment at={added} prefix="Added " style="day" />
      {' · '}
      {used === null ? (
        'Not used yet'
      ) : (
        <LocalMoment at={used} prefix="Last used " style="day" />
      )}
    </>
  );
}
