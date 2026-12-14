'use client';

import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import Image from 'next/image';
import { useState } from 'react';

import FoldPresence from '@/components/motion/FoldPresence';
import { HIT_ALL } from '@/components/ui/button/hitArea';
import ExpandChevron from '@/components/ui/icon/ExpandChevron';
import { closeGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import cn from '@/lib/cn';
import { fill, WELCOME_COPY } from '@/lib/welcome/copy';

export type PickItem = Readonly<{
  label: string;
  tile: AppWelcomeTile;
}>;

const REMOVE_BUTTON = `${HIT_ALL[6]} relative flex size-6 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/14 hover:text-white`;

/**
 * One collapsible pill above the grid ("Watching · 3" or "3 seen") matching
 * prototype `.ppill` with up to three overlapping mini posters (`.pfaces`),
 * opening into removable chips so 12 picks still cost only one line at rest.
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
  const faces = items
    .map((item) => item.tile)
    .filter((tile) => Boolean(tile.poster))
    .slice(0, 3);
  const toggle = () => setOpen((value) => !value);
  const pillClass = cn(
    'inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-white/6 pr-3.5 text-body-sm font-medium text-white tabular-nums shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)] transition-colors hover:bg-white/10',
    faces.length > 0 ? 'pl-1.5' : 'pl-3.5',
  );
  return (
    <div className="flex flex-col items-center gap-2.5">
      <button
        aria-expanded={open}
        className={pillClass}
        onClick={toggle}
        type="button"
      >
        {faces.length > 0 ? (
          <span aria-hidden="true" className="inline-flex items-center">
            {faces.map((tile, index) => (
              <span
                className={cn(
                  'relative h-[30px] w-5 overflow-hidden rounded-[5px] bg-white/10 ring-2 ring-[#0e1213]',
                  index > 0 && '-ml-2',
                )}
                key={tile.seriesId}
              >
                {tile.poster ? (
                  <Image
                    alt=""
                    className="object-cover"
                    fill
                    sizes="20px"
                    src={tile.poster}
                  />
                ) : null}
              </span>
            ))}
          </span>
        ) : null}
        <span>{label}</span>
        <ExpandChevron open={open} size={13} />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <FoldPresence key="chips">
            <ul className="flex flex-wrap justify-center gap-2 pt-0.5">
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
                        className="max-w-[180px] cursor-pointer truncate hover:underline"
                        onClick={handleOpen}
                        type="button"
                      >
                        {tile.title}
                      </button>
                    ) : (
                      <span className="max-w-[180px] truncate">
                        {tile.title}
                      </span>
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
          </FoldPresence>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
