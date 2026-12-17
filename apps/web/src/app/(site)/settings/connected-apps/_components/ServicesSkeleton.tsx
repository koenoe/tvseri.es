import { CONNECTION_SERVICES } from '@tvseri.es/schemas';

import { ServiceRowGhost } from '@/components/connections/pass/PassGhosts';
import { SERVICE_ROWS } from '@/components/connections/serviceRows';
import { TextLine } from '@/components/ui/ghost/ghosts';

/**
 * Before the statuses: the list's title and a row per service, none named,
 * as the order (and what's linked) is what's loading
 */
export default function ServicesSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3" inert>
      <TextLine className="text-title-3" width="w-44" />
      <div className={SERVICE_ROWS}>
        {CONNECTION_SERVICES.map((service) => (
          <ServiceRowGhost key={service} />
        ))}
      </div>
    </div>
  );
}
