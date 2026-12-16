import { ButtonFace, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import { plusGlyph } from '@/components/ui/icon/glyphs';
import { MD_BUTTON } from '@/lib/connections/appButtons';
import { PASSKEY_ADD, PASSKEYS_TITLE } from '@/lib/passkeys/passkeyCopy';

import { DataCard, DataRow } from '../../_components/DataCard';

const TITLE = <TextLine className="text-body-sm" width="w-24" />;

const NO_ACTION = null;

const ADD = (
  <ButtonFace className={MD_BUTTON} icon={plusGlyph} size="md" variant="tonal">
    {PASSKEY_ADD.action}
  </ButtonFace>
);

/**
 * The card as most members find it: one row (none yet, or one passkey, as
 * tall from md, where its buttons sit beside its lines) and Add a passkey,
 * whose static title stays; the lines are ghosts
 */
export default function PasskeysSkeleton() {
  return (
    <div aria-hidden="true" className={PULSE}>
      <DataCard dot="bg-white/75" title={PASSKEYS_TITLE}>
        <DataRow action={NO_ACTION} title={TITLE}>
          <TextLine className="text-meta" width="w-56" />
        </DataRow>
        <DataRow action={ADD} title={PASSKEY_ADD.title}>
          <TextLine className="text-meta" width="w-64" />
        </DataRow>
      </DataCard>
    </div>
  );
}
