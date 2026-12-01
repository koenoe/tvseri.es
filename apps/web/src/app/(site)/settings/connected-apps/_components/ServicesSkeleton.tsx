import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import { TextLine } from '@/components/ui/ghost/ghosts';
import AppHeaderGhost, { APP_CARD_GHOST_CLASS } from './AppHeaderGhost';
import { APP_CARDS_CLASS } from './layout';

/** A name not known yet: its line box, in the name's type */
const NAME = <TextLine className="text-title-3" width="w-32" />;

/**
 * The streaming services while their statuses are read: as many cards as
 * there are services, each its closed header, none named, as the order
 * (problems first) is what's loading. Every card has the same height, so
 * nothing moves when they arrive in their order. Inert.
 */
export default function ServicesSkeleton() {
  return (
    <div aria-hidden="true" className={APP_CARDS_CLASS} inert>
      {CONNECTION_SERVICES.map((service) => (
        <div className={APP_CARD_GHOST_CLASS} key={service}>
          <AppHeaderGhost name={NAME} pills={NO_PILLS} />
        </div>
      ))}
    </div>
  );
}

const NO_PILLS: ReadonlyArray<string> = [];
