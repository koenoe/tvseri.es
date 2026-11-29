import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import MarkControl from '@/components/marking/MarkControl';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import type { ControlStatesRead } from '@/lib/marking/controlState';
import showPath from '@/lib/routing/showPath';

type SpotlightShow = Readonly<{
  id: number;
  slug: string;
  title: string;
  backdrop: string | null;
  /** the show's title treatment (TMDB logo); the title as text without one */
  logo: string | null;
}>;

type Props = Readonly<{
  /** the overline: "Start here", "Returning Tue Nov 17" (a pink one for a premiere) */
  kicker: ReactNode;
  /** a `MetaRow` (year, seasons, genre); desktop only, phones drop it */
  meta?: ReactNode;
  /** one plain body-sm line built from the data, never an invented fact */
  reason: string;
  /** "3 seasons", the end of the control's Finished */
  seasons?: string | null;
  show: SpotlightShow;
  /** the viewer's state for the show (`loadSeriesStates`) */
  states?: ControlStatesRead;
}>;

/**
 * The Feature variant's crop, dimmed (an override): the kicker, logo, facts,
 * reason and control run up most of the tile, past where the Feature's
 * shade reaches on a phone, so the picture itself steps back
 */
const SPOTLIGHT_BACKDROP = `${titleArt({ variant: 'feature' }).backdrop} brightness-62 saturate-80`;

/** The logo's (or the written title's) link: it dims a little on hover */
const TITLE_LINK =
  'pointer-events-auto mt-2 block transition-opacity duration-200 hover:opacity-85 md:mt-4';

/**
 * The hero's recommendation tile (title left, recommendation tile right),
 * the Feature variant (`TitleArt`): the backdrop dimmed under its shade, a kicker,
 * the show's logo (its name without one), then 16px under it a meta line,
 * the reason and the Watchlist + Seen it control (one button in the viewer's state
 * once they have the show). The whole tile opens the show. Never the show page's rating or
 * circles. 440 tall in the hero's 640 column, 300 at full width on a phone (the backdrop shows above the text).
 */
export default function Spotlight({
  kicker,
  meta,
  reason,
  seasons,
  show,
  states,
}: Props) {
  const href = showPath(show.id, show.slug);
  const mark = { href, id: show.id, seasons, title: show.title };
  return (
    <article
      aria-label={show.title}
      className="relative h-75 overflow-hidden rounded-16 bg-[#1b2122] image-rim md:h-110"
      data-hairline
    >
      {/* the backdrop and its shade: one layer, clipped once by the corners */}
      <span aria-hidden className={PICTURE_LAYER}>
        {show.backdrop ? (
          <Image
            alt=""
            className={SPOTLIGHT_BACKDROP}
            fill
            // the hero's tile: above the fold, often the LCP image
            loading="eager"
            sizes="(min-width: 1024px) 640px, calc(100vw - 32px)"
            src={show.backdrop}
          />
        ) : null}
        <TitleArtShade variant="feature" />
      </span>
      {/* The whole tile opens the show, for a pointer; the keyboard and
          screen readers have the title's link. The text lets clicks through
          to it, the links and the pills take their own. */}
      <Link
        aria-hidden="true"
        className="absolute inset-0"
        href={href}
        tabIndex={-1}
      />
      <TitleArtFoot as="div" passThrough variant="feature">
        {/* the kicker, then the logo 16 under it (8 on a phone) */}
        <div className="flex flex-col items-start">
          <p className="text-overline text-white/60 uppercase">{kicker}</p>
          <Link aria-label={show.title} className={TITLE_LINK} href={href}>
            <TitleArt
              alt=""
              src={show.logo}
              title={show.title}
              variant="feature"
            />
          </Link>
        </div>
        <div className="flex flex-col items-start">
          {meta ? <div className="max-md:hidden">{meta}</div> : null}
          <p className="max-w-[520px] text-body-sm text-white/80 md:mt-3">
            {reason}
          </p>
          <div className="pointer-events-auto mt-4 flex items-center md:mt-6">
            <MarkControl look="landing" show={mark} states={states} />
          </div>
        </div>
      </TitleArtFoot>
    </article>
  );
}
