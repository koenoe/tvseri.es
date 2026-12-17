import AddToChrome from '@/components/extension/AddToChrome';
import {
  EXTENSION_WORDS,
  waitingReasons,
} from '@/lib/extension/extensionWords';

import {
  CARD_ACTIONS,
  CARD_WHY,
  CardHead,
  EXTENSION_MARK,
  EXTENSION_NAME,
  RAIL_CARD,
} from './cardParts';

/**
 * Nothing answered the ping: why it waits and Add to Chrome. Also the
 * ghost's drawing where the page knows before its first paint that nothing
 * can answer (`ExtensionCardGhost`).
 */
export default function MissingExtensionCard() {
  return (
    <div className={RAIL_CARD}>
      <CardHead
        lead={EXTENSION_MARK}
        name={EXTENSION_NAME}
        sub={EXTENSION_WORDS.notInstalled}
      />
      <p className={CARD_WHY}>{waitingReasons('connect', '').missing}</p>
      <div className={CARD_ACTIONS}>
        <AddToChrome />
      </div>
    </div>
  );
}
