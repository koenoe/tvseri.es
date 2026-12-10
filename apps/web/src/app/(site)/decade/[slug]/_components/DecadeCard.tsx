import Link from 'next/link';

import MarkControl from '@/components/marking/MarkControl';
import CrossFade from '@/components/motion/CrossFade';
import {
  CARD_PAD,
  CARD_RADIUS,
  CARD_SURFACE,
} from '@/components/ui/card/cardStyles';
import {
  calendarGlyph,
  seasonGlyph,
  variantTvGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import cn from '@/lib/cn';
import type { LandscapeShow } from '@/lib/discover/decade/landscape';
import type { ControlStatesRead } from '@/lib/marking/controlState';
import showPath from '@/lib/routing/showPath';

type Show = Pick<
  LandscapeShow,
  'id' | 'kicker' | 'length' | 'network' | 'reason' | 'slug' | 'title' | 'year'
>;

/**
 * The selected show's words (the phone's sheet too). No rating block and no
 * show-page circles: this is a decade page.
 */
export function DecadeCardText({
  show,
  titleId,
}: Readonly<{ show: Show; titleId?: string }>) {
  const href = showPath(show.id, show.slug);
  return (
    <div className="flex min-w-0 flex-col items-start">
      <p className="text-overline text-white/60 uppercase">{show.kicker}</p>
      <Link
        className="mt-2 text-title-3 text-white transition-colors hover:text-white/80"
        href={href}
        id={titleId}
      >
        {show.title}
      </Link>
      <MetaRow className="mt-2">
        <MetaItem icon={calendarGlyph}>{show.year}</MetaItem>
        <MetaItem icon={variantTvGlyph} shrink>
          {show.network}
        </MetaItem>
        <MetaItem icon={seasonGlyph}>{show.length}</MetaItem>
      </MetaRow>
      <p className="mt-3 text-body-sm text-white/80">{show.reason}</p>
    </div>
  );
}

type Actions = Readonly<{
  show: Pick<LandscapeShow, 'id' | 'length' | 'slug' | 'title'>;
  states: ControlStatesRead;
}>;

export function DecadeCardActions({ show, states }: Actions) {
  const mark = {
    href: showPath(show.id, show.slug),
    id: show.id,
    seasons: show.length,
    title: show.title,
  };
  return (
    <div className="flex items-center pt-1">
      <MarkControl look="decade" show={mark} states={states} />
    </div>
  );
}

/** The card's corners and padding, which its ghost (`DecadeSections`) takes too */
export const DECADE_CARD_BOX = cn(CARD_RADIUS, CARD_PAD);

const CARD = cn(
  'mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-8 max-md:hidden',
  CARD_SURFACE,
  DECADE_CARD_BOX,
);

/**
 * The card stays; a newly picked show's words cross-fade in its place
 * (`CrossFade`)
 */
export default function DecadeCard({
  show,
  states,
}: Readonly<{ show: Show; states: ControlStatesRead }>) {
  return (
    <div aria-live="polite" className={CARD} data-slot="decade-card">
      <CrossFade frame="min-w-0" swapKey={show.id}>
        <DecadeCardText show={show} />
      </CrossFade>
      <DecadeCardActions show={show} states={states} />
    </div>
  );
}
