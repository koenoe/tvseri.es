'use client';

import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { useState } from 'react';

import { HIT_ALL } from '@/components/ui/button/hitArea';
import ExpandChevron from '@/components/ui/icon/ExpandChevron';
import { closeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

export type PickItem = Readonly<{
  label: string;
  tile: AppWelcomeTile;
}>;

const REMOVE_BUTTON = `${HIT_ALL[6]} relative flex size-6 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/14 hover:text-white`;

/**
 * One collapsible pill above the grid ("Watching · 3" or "3 seen") that opens
 * into removable chips so 12 picks still cost only one line at rest.
 */
export default function PicksBar({
  items,
  label,
  onOpen,
  onRemove,
}: Readonly<{
  items: ReadonlyArray<PickItem>;
  label: string;
  onOpen?: (tile: AppWelcomeTile) => void;
  onRemove: (tile: AppWelcomeTile) => void;
}>) {
  const [open, setOpen] = useState(false);
  if (items.length === 0) {
    return null;
  }
  const toggle = () => setOpen((value) => !value);
  return (
    <div className="flex flex-col items-center gap-2.5">
      <button
        aria-expanded={open}
        className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-full bg-white/10 px-3.5 text-caption font-medium text-white tabular-nums transition-colors hover:bg-white/16"
        onClick={toggle}
        type="button"
      >
        <span>{label}</span>
        <ExpandChevron open={open} size={13} />
      </button>
      {open ? (
        <ul className="flex flex-wrap justify-center gap-2">
          {items.map(({ label: answer, tile }) => {
            const removeLabel = fill(WELCOME_COPY.watching.remove, {
              title: tile.title,
            });
            const handleOpen = onOpen ? () => onOpen(tile) : undefined;
            const handleRemove = () => onRemove(tile);
            return (
              <li
                className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 pl-3 pr-1 text-caption text-white"
                key={tile.seriesId}
              >
                {handleOpen ? (
                  <button
                    className="cursor-pointer truncate max-w-[180px] hover:underline"
                    onClick={handleOpen}
                    type="button"
                  >
                    {tile.title}
                  </button>
                ) : (
                  <span className="truncate max-w-[180px]">{tile.title}</span>
                )}
                <span className="text-white/60">{answer}</span>
                <button
                  aria-label={removeLabel}
                  className={REMOVE_BUTTON}
                  onClick={handleRemove}
                  type="button"
                >
                  <Icon glyph={closeGlyph} size={12} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
