'use client';

import type { RefCallback } from 'react';

import AppTile from '@/components/brand/AppTile';
import ExpandChevron from '@/components/ui/icon/ExpandChevron';
import { chevronRightGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { AppBrand } from '@/lib/connections/services';
import { PassDot } from './PassStatus';
import { ROW_BOX } from './RowGhost';

// contrast-exempt: non-text, 1.4.11, 3.55:1 on the rows' white/5 over the page (#1c2223)
const CHEVRON = 'text-white/40';

/**
 * An app not linked yet: one 64 row in a list (`SERVICE_ROWS`), a service
 * beside the wallet or Plex under Media server. It is a button where a
 * press connects it here; elsewhere it only says so.
 */
export default function AppRow({
  app,
  dot = null,
  id,
  name,
  onPress,
  pending = false,
  ref,
  text,
  toggle,
}: Readonly<{
  app: AppBrand;
  dot?: 'running' | null;
  /** For focus to land on it (after a Disconnect) */
  id?: string;
  name: string;
  /** Null: it can't connect here */
  onPress: (() => void) | null;
  /** Its press is under way: still there, not pressable again */
  pending?: boolean;
  /** Where focus returns (a code shown in its place, cancelled) */
  ref?: RefCallback<HTMLElement>;
  text: string;
  /** Its press opens a part under it (a list it keeps) instead of connecting */
  toggle?: Readonly<{ controls: string; open: boolean }>;
}>) {
  const content = (
    <>
      <AppTile app={app} size="row" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px]/5.5 font-medium">{name}</span>
        <span className="flex min-w-0 items-center gap-2 text-meta text-white/80">
          {dot ? <PassDot dot={dot} /> : null}
          <span className="truncate">{text}</span>
        </span>
      </span>
    </>
  );
  const classes = `${ROW_BOX} text-left`;
  if (onPress === null) {
    return (
      <div
        className={`${classes} outline-none`}
        id={id}
        ref={ref}
        // No button here, but a Disconnect's focus still lands on it
        tabIndex={id === undefined ? undefined : -1}
      >
        {content}
      </div>
    );
  }
  return (
    <button
      aria-busy={pending || undefined}
      aria-controls={toggle?.controls}
      aria-disabled={pending || undefined}
      aria-expanded={toggle?.open}
      className={`${classes} cursor-pointer transition-colors duration-150 hover:bg-white/4 aria-disabled:cursor-default`}
      id={id}
      onClick={pending ? undefined : onPress}
      ref={ref}
      type="button"
    >
      {content}
      {toggle ? (
        <ExpandChevron className={CHEVRON} open={toggle.open} size={14} />
      ) : (
        <Icon className={CHEVRON} glyph={chevronRightGlyph} size={14} />
      )}
    </button>
  );
}
