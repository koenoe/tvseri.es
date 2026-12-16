import { MANUAL_SYNC_PILL } from '@/lib/connections/cardWords';
import type { AppBrand } from '@/lib/connections/services';
import AppPill from './AppPill';

const { short, word } = MANUAL_SYNC_PILL;
const REST = word.slice(short.length + 1);

/**
 * Outlined: a fact, not a control. A phone-wide header has room for the state
 * pill and "Manual" only (the toggle shares the row); the rest stays for screen
 * readers
 */
export default function ManualSyncPill({
  brand,
}: Readonly<{ brand: AppBrand }>) {
  return (
    <AppPill brand={brand} variant="fact">
      {short}
      <span className="max-md:sr-only"> {REST}</span>
    </AppPill>
  );
}
