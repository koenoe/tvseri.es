import type { ConnectionService } from '@tvseri.es/schemas';

import AppTile from '@/components/brand/AppTile';
import Button from '@/components/ui/button/Button';
import { extensionGlyph } from '@/components/ui/icon/glyphs';
import { focusOnMount } from '@/lib/a11y/focusOnMount';
import { ignoreKeyRepeat } from '@/lib/a11y/ignoreKeyRepeat';
import { EXTENSION_WORDS } from '@/lib/extension/extensionWords';

import ConfirmInExtension from '../ConfirmInExtension';
import { CARD_ACTIONS, CardHead, RAIL_CARD_PAIRING } from './cardParts';

/** The confirm block sits 14 under the head */
const CONFIRM = 'mt-3.5';

/**
 * The extension's card while a pass pairs (`passes-spec` §1.6): the
 * service, the code to compare in the extension's popup, and the way back
 * into it. Presentational: the pairing pass renders it into the rail
 * (`RailPairingSlot`) and owns what the buttons do.
 */
export default function ExtensionPairing({
  code,
  name,
  onCancel,
  onOpen,
  service,
}: Readonly<{
  code: string;
  name: string;
  onCancel: () => void;
  onOpen: () => void;
  service: ConnectionService;
}>) {
  const title = `Connect ${name}`;
  const tile = <AppTile app={service} size="strip" />;
  return (
    // `data-pairing`: focus in here is the pairing's, so a link landing
    // moves it on (`usePairing`)
    <section aria-label={title} className={RAIL_CARD_PAIRING} data-pairing="">
      <CardHead lead={tile} name={title} sub={EXTENSION_WORDS.name} />
      <div className={CONFIRM}>
        <ConfirmInExtension code={code} />
      </div>
      {/* Focus arrives on Cancel from a press (Connect, Connect again,
          Get a new code): Enter held there mustn't press it too */}
      <div className={CARD_ACTIONS} onKeyDownCapture={ignoreKeyRepeat}>
        <Button icon={extensionGlyph} onClick={onOpen} variant="tonal">
          {EXTENSION_WORDS.open}
        </Button>
        {/* Keyed by the code: each new code puts focus here, where the
            button pressed has gone */}
        <Button
          key={code}
          onClick={onCancel}
          ref={focusOnMount}
          variant="quiet"
        >
          Cancel
        </Button>
      </div>
    </section>
  );
}
