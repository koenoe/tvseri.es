import { formatGrouped } from '@tvseri.es/utils';
import Image from 'next/image';
import { PANEL_GLASS } from '@/components/ui/glass/glass';
import cn from '@/lib/cn';
import { peopleCount } from '@/lib/series/castAndCrew';

import type { ShowCast } from '@/lib/series/pageLoaders';
import CastSheetButton from './CastSheetButton';

/** Phones only: the desktop row takes over from md */
const STACK =
  'block w-full rounded-8 text-left outline-none focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4 md:hidden';

/**
 * Six slots (five faces and "+N") across the full width, each over the last
 * by 10px: a sixth of the width plus its share of the overlaps, so the faces
 * are as big as the phone allows; a show with fewer keeps the same size
 */
const CIRCLE =
  'aspect-square w-[calc((100%+50px)/6)] shrink-0 rounded-full border-2 border-white not-first:-ml-2.5';

const PHOTO = cn(CIRCLE, 'object-cover object-top');

/** "+N": the first-tracking prompt's glass */
const MORE = cn(
  CIRCLE,
  'flex items-center justify-center font-semibold text-[17px]',
  PANEL_GLASS,
);

const MORE_LONG = cn(MORE, 'text-[13px]');

export default function CastStack({ cast }: Readonly<{ cast: ShowCast }>) {
  // everyone the sheet lists besides these faces, as the desktop's "+N"
  const rest = cast.peopleCount - cast.stack.length;
  const more = formatGrouped(rest);
  const label = `All cast and crew, ${peopleCount(cast.peopleCount)}`;
  // four digits and more get a smaller size, so "+2,798" stays inside the circle
  const moreClass = rest >= 1000 ? MORE_LONG : MORE;
  return (
    <CastSheetButton className={STACK} label={label} total={cast.peopleCount}>
      <span aria-hidden="true" className="flex items-center">
        {cast.stack.map((person) => (
          <Image
            alt=""
            className={PHOTO}
            height={160}
            key={person.id}
            sizes="20vw"
            src={person.image}
            width={160}
          />
        ))}
        {rest > 0 ? <span className={moreClass}>+{more}</span> : null}
      </span>
    </CastSheetButton>
  );
}

const GHOST_FACES = Array.from({ length: 6 }, (_, index) => index);

/**
 * Stacked like the photos (opaque, ringed): the ghost fill's tone made solid
 * (white at 5% over the page), ringed in the page colour, so an overlap shows
 * the face in front instead of the fill painted twice
 */
const GHOST_CIRCLE = cn(
  CIRCLE,
  'border-(--color-page) bg-[color-mix(in_srgb,var(--color-page)_95%,white)]',
);

export function CastStackSkeleton() {
  return (
    <span className="block md:hidden">
      <span className="flex items-center">
        {GHOST_FACES.map((index) => (
          <span className={GHOST_CIRCLE} key={index} />
        ))}
      </span>
    </span>
  );
}
