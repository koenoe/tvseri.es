'use client';

import { type ReactNode, useId } from 'react';

import AddToChrome from '@/components/extension/AddToChrome';
import UpdateExtension from '@/components/extension/UpdateExtension';
import Button from '@/components/ui/button/Button';
import { ButtonFace } from '@/components/ui/ghost/ghosts';
import { plugGlyph, refreshGlyph } from '@/components/ui/icon/glyphs';
import { PRIMARY_BUTTON } from '@/lib/connections/appButtons';
import type { ExtensionCheck } from '@/lib/extension/extension';
import {
  type ExtensionVerb,
  waitingReasons,
} from '@/lib/extension/extensionWords';
import { useConnectedService } from './ServiceContext';

const ROW = 'flex flex-wrap items-center gap-2';

const GLYPH = { connect: plugGlyph, sync: refreshGlyph } as const;

/**
 * Connect, once the extension is installed. Without it (or with one too old
 * for this service), Add to Chrome leads and Connect waits, disabled, with
 * the reason. While the browser is checked, only Connect's box, so nothing
 * jumps. `children` close the row. On a card that opened because the
 * service signed it out, the primary action gets its one flash. `verb`
 * `sync`: the same for a manual-sync service's Sync now.
 */
export default function ServiceConnectActions({
  children,
  extension,
  label,
  onConnect,
  pending,
  verb = 'connect',
}: Readonly<{
  children?: ReactNode;
  extension: ExtensionCheck;
  /** "Connect Netflix" (the service by name), "Connect again", "Sync now" */
  label: string;
  onConnect: () => void;
  pending: boolean;
  verb?: ExtensionVerb;
}>) {
  const { copy, name } = useConnectedService();
  const reasonId = useId();
  const reasons = waitingReasons(verb, name);
  const unsupported =
    verb === 'connect'
      ? copy.unavailable
      : 'Sync it from Chrome on a computer.';
  const glyph = GLYPH[verb];
  if (extension === 'unsupported') {
    return (
      <>
        <p className="text-meta text-pretty text-white/80">{unsupported}</p>
        {children ? <div className={ROW}>{children}</div> : null}
      </>
    );
  }
  if (extension === 'checking') {
    return (
      <div className={ROW}>
        <span aria-hidden="true" className="contents">
          <ButtonFace
            className={PRIMARY_BUTTON}
            icon={glyph}
            size="md"
            variant="primary"
          >
            {label}
          </ButtonFace>
        </span>
        {children}
      </div>
    );
  }
  if (extension === 'present') {
    return (
      <div className={ROW}>
        <Button
          className={PRIMARY_BUTTON}
          icon={glyph}
          onClick={onConnect}
          pending={pending}
          variant="primary"
        >
          {label}
        </Button>
        {children}
      </div>
    );
  }
  const reason = extension === 'outdated' ? reasons.outdated : reasons.missing;
  return (
    <div className="flex flex-col gap-3">
      <div className={ROW}>
        {extension === 'outdated' ? (
          <UpdateExtension className={PRIMARY_BUTTON} />
        ) : (
          <AddToChrome className={PRIMARY_BUTTON} />
        )}
        <Button
          aria-describedby={reasonId}
          disabled
          icon={glyph}
          variant="tonal"
        >
          {label}
        </Button>
        {children}
      </div>
      <p className="text-meta text-white/60" id={reasonId}>
        {reason}
      </p>
    </div>
  );
}
