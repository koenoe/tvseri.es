import type { AppBrand } from '../../_lib/services';
import AppPill from './AppPill';

/** A manual-sync service's fact: also drawn by its placeholder */
export const MANUAL_SYNC_PILL = 'Manual sync only';

const [FIRST, ...REST] = MANUAL_SYNC_PILL.split(' ');

/**
 * A manual-sync service's fact, beside its state pill, in the neutral tone.
 * A phone-wide header has room for the state pill and "Manual" only (the
 * toggle shares the row); the rest stays for screen readers
 */
export default function ManualSyncPill({
  brand,
}: Readonly<{ brand: AppBrand }>) {
  return (
    <AppPill brand={brand} variant="available">
      {FIRST}
      <span className="max-md:sr-only"> {REST.join(' ')}</span>
    </AppPill>
  );
}
