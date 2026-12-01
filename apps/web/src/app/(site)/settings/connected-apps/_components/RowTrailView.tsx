'use client';

import type { MouseEvent } from 'react';
import RollingNumber from '@/components/motion/RollingNumber';
import SwapIn from '@/components/motion/SwapIn';
import Button from '@/components/ui/button/Button';
import { HIT_Y } from '@/components/ui/button/hitArea';
import {
  alertGlyph,
  historyGlyph,
  pendingGlyph,
  plugGlyph,
  refreshGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';
import cn from '@/lib/cn';
import { MD_BUTTON, PRIMARY_BUTTON } from '../../_lib/appButtons';
import type { RowTrail, TrailAction } from '../_lib/rowTrail';
import { APP_ROW_INFO_CLASS } from './layout';

/** A fact on the right: one line, its numbers in equal widths */
const META =
  'inline-flex items-center gap-1.5 whitespace-nowrap text-meta text-white/60 tabular-nums';
/** Said, not pushed: nothing for the viewer to do */
const WARN = cn(META, 'text-danger');
/** A plain count in a quiet outline */
const PILL =
  'inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-caption font-medium text-white/80 tabular-nums shadow-[inset_0_0_0_1px_rgb(255_255_255/0.2)]';

/** Above the toggle's reach, 44px to the pointer */
const ACTION = cn('relative', HIT_Y[2]);

const ACTIONS: Readonly<
  Record<
    TrailAction,
    Readonly<{ glyph: Glyph; label: string; primary: boolean }>
  >
> = {
  'connect-again': { glyph: plugGlyph, label: 'Connect again', primary: true },
  // the body's New URL, behind its confirm row
  'new-url': { glyph: historyGlyph, label: 'Create a new URL', primary: true },
  'sync-now': { glyph: refreshGlyph, label: 'Sync now', primary: false },
};

/** Nothing to say takes no room (nor the trail's gap) */
const INFO = cn(APP_ROW_INFO_CLASS, 'empty:hidden');

const PRIMARY = cn(ACTION, MD_BUTTON, PRIMARY_BUTTON);
const TONAL = cn(ACTION, MD_BUTTON);

function TrailParts({
  name,
  onAction,
  trail,
}: Readonly<{
  name: string;
  onAction: (event: MouseEvent<HTMLButtonElement>) => void;
  trail: RowTrail;
}>) {
  switch (trail.kind) {
    case 'none':
      return null;
    case 'action': {
      const { glyph, label, primary } = ACTIONS[trail.action];
      return (
        <Button
          className={primary ? PRIMARY : TONAL}
          icon={glyph}
          onClick={onAction}
          variant={primary ? 'primary' : 'tonal'}
        >
          {label}
          <span className="sr-only">: {name}</span>
        </Button>
      );
    }
    case 'queued':
      return (
        <span className={META}>
          <Icon glyph={pendingGlyph} size={13} />
          Sync queued
        </span>
      );
    case 'running':
      return (
        <span className={META}>
          <Icon glyph={pendingGlyph} size={13} />
          <span>
            Syncing now
            {/* The open body's Sync line says the counts; here they only roll */}
            {trail.written > 0 ? (
              <span aria-hidden="true">
                {' · '}
                <RollingNumber value={trail.written} /> new
              </span>
            ) : null}
          </span>
        </span>
      );
    case 'warn':
      return (
        <>
          <span className={WARN}>
            <Icon glyph={alertGlyph} size={13} />
            Last sync didn’t finish
          </span>
          {trail.review > 0 ? (
            <span className={PILL}>{trail.review} to review</span>
          ) : null}
        </>
      );
    case 'facts':
      return (
        <>
          {trail.week > 0 ? (
            <span className={META}>{trail.week} this week</span>
          ) : null}
          {trail.review > 0 ? (
            <span className={PILL}>{trail.review} to review</span>
          ) : null}
        </>
      );
  }
}

/** The swap's key: a new kind (or next step) swaps in, a count rolls in place */
const keyOf = (trail: RowTrail): string =>
  trail.kind === 'action' ? trail.action : trail.kind;

/**
 * A row's right side (`rowTrail`): what replaces what rises in
 * (`SwapIn`, 200ms, 6px), a running count rolls (`RollingNumber`). None on
 * a phone. The next step names its app to a screen reader, as every row
 * has one of the same words.
 */
export default function RowTrailView({
  name,
  onAction,
  trail,
}: Readonly<{
  name: string;
  /** The next step's press (`trail.kind` is `action`) */
  onAction: (event: MouseEvent<HTMLButtonElement>) => void;
  trail: RowTrail;
}>) {
  const key = keyOf(trail);
  return (
    <SwapIn className={INFO} swapKey={key}>
      <TrailParts name={name} onAction={onAction} trail={trail} />
    </SwapIn>
  );
}
