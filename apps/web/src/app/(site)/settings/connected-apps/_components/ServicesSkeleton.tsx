import { CONNECTION_SERVICES } from '@tvseri.es/schemas';

import HowItWorksRow from '@/components/connections/pass/HowItWorksRow';
import {
  GhostPass,
  OpenedGhost,
} from '@/components/connections/pass/PassGhosts';
import { ServiceRowGhost } from '@/components/connections/pass/RowGhost';
import { SERVICE_ROWS } from '@/components/connections/serviceRows';
import { TextLine } from '@/components/ui/ghost/ghosts';

/** Every head but the last one's: as many as show are the hint's (`pass.css`) */
const HEADS = CONNECTION_SERVICES;

/**
 * Before the statuses: the stack as tall as this browser last saw it
 * (`data-passes` on <html>, `lib/viewer/htmlHints.ts`), the last one whole,
 * then a row per service left; not known, a stack of 3; with none, only the rows.
 * Nothing is named, as the order (and what's linked) is what's loading. A
 * link to an open pass (`data-app`): that pass opened, beside the list from
 * 1280 and in its place under it. `pass.css` picks and places the parts.
 */
export default function ServicesSkeleton() {
  return (
    <div className="flex flex-col max-xl:contents" data-services-ghost="">
      <p className="sr-only" role="status">
        Loading your apps
      </p>
      <div className="max-xl:order-2" data-services-ghost="stack">
        <div aria-hidden="true" inert>
          <div data-services-ghost="heads">
            {HEADS.map((head) => (
              <div className="-mb-5.5 h-23.5" key={head}>
                <GhostPass />
              </div>
            ))}
          </div>
          <GhostPass face />
        </div>
        <div className="mt-5">
          <HowItWorksRow />
        </div>
      </div>
      <div
        aria-hidden="true"
        className="max-xl:order-5"
        data-services-ghost="rows"
        inert
      >
        <div className="flex flex-col gap-3">
          <TextLine className="text-title-3" width="w-44" />
          <div className={SERVICE_ROWS} data-services-ghost="list">
            {CONNECTION_SERVICES.map((service) => (
              <ServiceRowGhost key={service} />
            ))}
          </div>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="max-xl:order-2"
        data-services-ghost="page"
        inert
      >
        <div className="xl:sticky xl:top-8 xl:h-[calc(100svh-64px)] xl:overflow-clip xl:rounded-[22px] xl:bg-white/3 xl:px-6 xl:pt-4">
          <OpenedGhost />
        </div>
      </div>
    </div>
  );
}
