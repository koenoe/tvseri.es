'use client';

import type { AppWelcomeTile } from '@tvseri.es/schemas';
import { AnimatePresence } from 'motion/react';
import Image from 'next/image';
import { type ReactNode, useState } from 'react';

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
 * When `leading` is supplied (Watched's segmented tabs), md+ anchors the tabs
 * flush-left and this pill flush-right on one `min-h-10` row so marking the
 * first show causes zero layout shift; phones stay stacked and centred.
 */
export default function PicksBar({
  items,
  label,
  leading,
  onOpen,
  onRemove,
}: Readonly<{
  items: ReadonlyArray<PickItem>;
  label: string;
  leading?: ReactNode;
  onOpen?: (tile: AppWelcomeTile) => void;
  onRemove: (tile: AppWelcomeTile) => void;
}>) {
  const [open, setOpen] = useState(false);
  if (items.length === 0 && !leading) {
    return null;
  }
  const faces = items
    .map((item) => item.tile)
    .filter((tile) => Boolean(tile.poster))
    .slice(0, 3);
  const toggle = () => setOpen((value) => !value);
  const pillClass = cn(
    'inline-flex h-10 cursor-pointer items-center gap-2.5 rounded-full bg-white/6 pr-3.5 text-body-sm font-medium text-white tabular-nums shadow-[inset_0_0_0_1px_rgb(255_255_255/0.1)] transition-colors hover:bg-white/10',
    faces.length > 0 ? 'pl-2.5' : 'pl-3.5',
  );
  const pill =
    items.length > 0 ? (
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
                  'relative h-6 w-4 overflow-hidden rounded-[4px] bg-white/10 ring-[1.5px] ring-[#0e1213]',
                  index > 0 && '-ml-1.5',
                )}
                key={tile.seriesId}
              >
                {tile.poster ? (
                  <Image
                    alt=""
                    className="object-cover"
                    fill
                    sizes="16px"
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
    ) : null;

  const chipsAlign = leading
    ? 'justify-center md:justify-end'
    : 'justify-center';
  const chipsClass = cn('flex flex-wrap gap-2 pt-0.5', chipsAlign);
  const barRowClass = leading
    ? 'flex min-h-10 w-full flex-col items-center gap-3 md:flex-row md:items-center md:justify-between'
    : 'flex justify-center';

  return (
    <div className="flex w-full flex-col items-stretch gap-2.5">
      <div className={barRowClass}>
        {leading}
        {pill}
      </div>
      <AnimatePresence initial={false}>
        {open && items.length > 0 ? (
          <FoldPresence key="chips">
            <ul className={chipsClass}>
              {items.map(({ label: answer, tile }) => {
                const removeLabel = fill(WELCOME_COPY.watching.remove, {
                  title: tile.title,
                });
                const handleOpen = onOpen ? () => onOpen(tile) : undefined;
                const handleRemove = () => onRemove(tile);
                const chipClass = cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 pr-1 text-caption text-white',
                  tile.poster ? 'pl-1.5' : 'pl-3',
                );
                return (
                  <li className={chipClass} key={tile.seriesId}>
                    {tile.poster ? (
                      <span
                        aria-hidden="true"
                        className="relative h-[22px] w-[15px] shrink-0 overflow-hidden rounded-[4px] bg-white/10"
                      >
                        <Image
                          alt=""
                          className="object-cover"
                          fill
                          sizes="16px"
                          src={tile.poster}
                        />
                      </span>
                    ) : null}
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
