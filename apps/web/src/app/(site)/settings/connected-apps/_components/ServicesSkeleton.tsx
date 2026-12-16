import { CONNECTION_SERVICES } from '@tvseri.es/schemas';
import AppHeaderGhost, {
  APP_CARD_GHOST_CLASS,
} from '@/components/connections/AppHeaderGhost';
import { APP_CARDS_CLASS } from '@/components/connections/layout';
import { TextLine } from '@/components/ui/ghost/ghosts';

const NAME = <TextLine className="text-title-3" width="w-32" />;

/**
 * None named, as the order (problems first) is what's loading. Every card has
 * the same height, so nothing moves when they arrive in their order.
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
