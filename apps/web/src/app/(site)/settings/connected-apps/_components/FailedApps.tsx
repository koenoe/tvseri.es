import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import { ROW_BOX } from '@/components/connections/pass/RowGhost';
import { SERVICE_ROWS } from '@/components/connections/serviceRows';
import { didNotLoad } from '@/components/ui/error/unavailableCopy';
import RefreshRetry from '@/components/ui/row/RefreshRetry';
import type { AppBrand } from '@/lib/connections/services';
import { FailedApp } from './AppError';

const RETRY = <RefreshRetry />;
const CLASSES = `${SERVICE_ROWS} max-xl:order-2 xl:mb-5`;

/**
 * The apps whose status couldn't be read, above the passes: they may be
 * connected, so they aren't offered as ones to connect. Every service at
 * once is one line: one press asks for everything again.
 */
export default function FailedApps({
  ids,
}: Readonly<{ ids: ReadonlyArray<AppBrand> }>) {
  const all = CONNECTION_SERVICES.every((id) => ids.includes(id));
  const title = didNotLoad(
    ids.includes('plex') ? 'Your connected apps' : 'Your streaming services',
  );
  return (
    <div className={CLASSES} data-wallet-fades="">
      {all ? (
        <div className={ROW_BOX} role="alert">
          <p className="min-w-0 flex-1 text-body-sm font-medium">{title}</p>
          {RETRY}
        </div>
      ) : (
        ids.map((id) => <FailedApp action={RETRY} app={id} key={id} />)
      )}
    </div>
  );
}
