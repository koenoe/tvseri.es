import {
  PassGhost,
  ServiceRowGhost,
} from '@/components/connections/pass/PassGhosts';
import type { AppBrand } from '@/lib/connections/services';

/**
 * One service (or Plex) while its read streams: a pass's head in the wallet, a row in
 * the list (`ServiceCards` knows which from the page's statuses). Under an
 * error card the pass's ghost stays unplaced: the card takes its size
 */
export default function ServiceSkeleton({
  pass,
  placed = true,
  service,
}: Readonly<{ pass: boolean; placed?: boolean; service: AppBrand }>) {
  return (
    <div aria-hidden="true" inert>
      {pass ? (
        <PassGhost placed={placed} service={service} />
      ) : (
        <ServiceRowGhost service={service} />
      )}
    </div>
  );
}
