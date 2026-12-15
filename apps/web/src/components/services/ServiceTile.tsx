import type { WatchProvider } from '@tvseri.es/schemas';
import Image from 'next/image';
import { memo, useCallback } from 'react';

import { checkGlyph, plusGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import IconSwap from '@/components/ui/icon/IconSwap';
import cn from '@/lib/cn';

import { isTmdbImage } from '@/lib/media/isTmdbImage';
import { serviceName } from '@/lib/watchProviders/serviceName';

/** A service in "Popular in …": tap to add; the "+" shows on hover or keyboard focus */
export const TILE_LOOK = {
  badge:
    'bg-white/10 text-white/80 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100',
  image: 56,
  imageClass:
    'image-outline rounded-14 opacity-75 transition-opacity group-hover:opacity-100',
  label: 'text-caption font-medium text-white/80',
  tile: 'gap-2 bg-white/3 px-2 pt-4 pb-3 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.07)] hover:bg-white/6',
} as const;

/**
 * The welcome's picker toggles a tile in place (`pressed`): the badge always
 * shows, its + turning to a check, and a picked tile lights up, so nothing
 * moves while picking
 */
const TOGGLE_LOOK = {
  badge:
    'bg-white/10 text-white/80 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-aria-pressed:opacity-100 group-aria-pressed:bg-white group-aria-pressed:text-ink',
  image:
    'image-outline rounded-14 opacity-75 transition-opacity group-hover:opacity-100 group-aria-pressed:opacity-100',
  tile: 'aria-pressed:bg-white/8 aria-pressed:shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.55)]',
} as const;

type Props = Readonly<{
  className?: string;
  onToggle: (provider: WatchProvider) => void;
  /**
   * Picked or not, for a picker that toggles in place (the welcome); without
   * it the tile is Settings' "Add Netflix", which moves the service into
   * your list
   */
  pressed?: boolean;
  provider: WatchProvider;
}>;

/**
 * Settings: a tap saves at once ("Add Netflix") and moves it into your
 * services: an action, not a toggle, so no `aria-pressed`. With `pressed`
 * (the welcome) it is a toggle named by the service.
 */
function ServiceTile({ className, onToggle, pressed, provider }: Props) {
  const look = TILE_LOOK;
  const toggle = pressed !== undefined;
  const name = serviceName(provider);
  const label = toggle ? name : `Add ${name}`;
  const classes = cn(
    'group relative flex min-w-0 cursor-pointer flex-col items-center rounded-16 text-center transition-[background-color,box-shadow,color,scale] duration-150 ease-out active:scale-96',
    look.tile,
    toggle && TOGGLE_LOOK.tile,
    className,
  );
  const imageClasses = cn(
    'aspect-square shrink-0',
    toggle && 'max-md:size-11',
    toggle ? TOGGLE_LOOK.image : look.imageClass,
  );
  const badgeClasses = cn(
    'absolute top-2 right-2 flex size-5 items-center justify-center rounded-full transition-colors duration-150',
    toggle && 'max-md:top-1.5 max-md:right-1.5 max-md:size-[18px]',
    toggle ? TOGGLE_LOOK.badge : look.badge,
  );
  const labelClasses = cn('max-w-full truncate', look.label);
  const handleClick = useCallback(
    () => onToggle(provider),
    [onToggle, provider],
  );
  const unoptimized = !isTmdbImage(provider.logo);
  return (
    <button
      aria-label={label}
      aria-pressed={pressed}
      className={classes}
      onClick={handleClick}
      title={label}
      type="button"
    >
      <Image
        alt=""
        className={imageClasses}
        height={look.image}
        src={provider.logo}
        unoptimized={unoptimized}
        width={look.image}
      />
      <span className={labelClasses}>{name}</span>
      <span aria-hidden="true" className={badgeClasses}>
        {toggle ? (
          <IconSwap
            className="size-3"
            glyph={pressed ? checkGlyph : plusGlyph}
            size={13}
          />
        ) : (
          <Icon className="size-3" glyph={plusGlyph} size={13} />
        )}
      </span>
    </button>
  );
}

const MemoServiceTile = memo(ServiceTile);
MemoServiceTile.displayName = 'ServiceTile';

export default MemoServiceTile;
