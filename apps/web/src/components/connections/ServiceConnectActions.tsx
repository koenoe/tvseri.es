'use client';

import { type ReactNode, useId } from 'react';

import AddToChrome from '@/components/extension/AddToChrome';
import Button from '@/components/ui/button/Button';
import ButtonLink from '@/components/ui/button/ButtonLink';
import { ButtonFace } from '@/components/ui/ghost/ghosts';
import {
  plugGlyph,
  refreshGlyph,
  updateGlyph,
} from '@/components/ui/icon/glyphs';
import { PRIMARY_BUTTON } from '@/lib/connections/appButtons';
import type { ExtensionCheck } from '@/lib/extension/extension';
import FlashTarget from './motion/NeedsYouFlash';
import { useConnectedService } from './ServiceContext';

const ROW = 'flex flex-wrap items-center gap-2';

/**
 * What the extension is needed for: a Connect, or a manual-sync service's
 * Sync now (Disney+), which goes through it each time
 */
type Verb = 'connect' | 'sync';

const GLYPH = { connect: plugGlyph, sync: refreshGlyph } as const;

/** Why the action waits, while the extension can't take it */
const reasonsFor = (verb: Verb, name: string, unavailable: string) =>
  verb === 'connect'
    ? {
        missing: 'Add the extension to Chrome first, then connect here.',
        outdated: `This version of the extension can’t connect ${name} yet. Update it first.`,
        unsupported: unavailable,
      }
    : {
        missing: 'Add the extension to Chrome first, then sync here.',
        outdated: `This version of the extension can’t sync ${name} yet. Update it first.`,
        unsupported: 'Sync it from Chrome on a computer.',
      };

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
  verb?: Verb;
}>) {
  const { copy, name } = useConnectedService();
  const reasonId = useId();
  const reasons = reasonsFor(verb, name, copy.unavailable);
  const glyph = GLYPH[verb];
  if (extension === 'unsupported') {
    return (
      <>
        <p className="text-meta text-pretty text-white/80">
          {reasons.unsupported}
        </p>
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
        <FlashTarget>
          <Button
            className={PRIMARY_BUTTON}
            icon={glyph}
            onClick={onConnect}
            pending={pending}
            variant="primary"
          >
            {label}
          </Button>
        </FlashTarget>
        {children}
      </div>
    );
  }
  const reason = extension === 'outdated' ? reasons.outdated : reasons.missing;
  return (
    <div className="flex flex-col gap-3">
      <div className={ROW}>
        <FlashTarget>
          {extension === 'outdated' ? (
            <ButtonLink
              className={PRIMARY_BUTTON}
              href="/extension"
              icon={updateGlyph}
              variant="primary"
            >
              Update the extension
            </ButtonLink>
          ) : (
            <AddToChrome className={PRIMARY_BUTTON} />
          )}
        </FlashTarget>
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
