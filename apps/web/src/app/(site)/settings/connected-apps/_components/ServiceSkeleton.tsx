import { PassGhost } from '@/components/connections/pass/PassGhosts';
import { ServiceRowGhost } from '@/components/connections/pass/RowGhost';
import type { AppBrand } from '@/lib/connections/services';

/**
 * One service (or Plex) while its read streams: a pass's head in the wallet, a row in
 * the list (`ServiceCards` knows which from the page's statuses)
 */
export default function ServiceSkeleton({
  pass,
  service,
}: Readonly<{ pass: boolean; service: AppBrand }>) {
  return pass ? (
    // No box of its own: the pass's place is the stack's grid item (`pass.css`)
    <div aria-hidden="true" className="contents" inert>
      <PassGhost service={service} />
    </div>
  ) : (
    <div aria-hidden="true" inert>
      <ServiceRowGhost service={service} />
    </div>
  );
}
