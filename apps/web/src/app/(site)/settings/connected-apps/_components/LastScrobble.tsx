import { episodeCode } from '@tvseri.es/schemas';
import Image from 'next/image';
import type { ReactNode } from 'react';

import CrossFade from '@/components/motion/CrossFade';
import CodeBadge from '@/components/ui/button/CodeBadge';
import { clockGlyph, eyeGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import MomentLabel from '@/components/ui/title/MomentLabel';
import TitleArt, { TitleArtShade } from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';

import LocalMoment from '../../_components/LocalMoment';

export type LastShow = Readonly<{
  backdrop: string | null;
  logo: string | null;
  title: string;
}>;

const { backdrop: CARD_BACKDROP } = titleArt({ variant: 'card' });

/**
 * A newer play swaps the backdrop and the words in place (`CrossFade`); the
 * fade over the backdrop, the overline and the week stay put, so the week's
 * bars don't grow again and a pressed day keeps its focus. The backdrop's
 * layers fill the picture layer, the image placed in each.
 */
const BACKDROP_STACK = 'absolute inset-0';
const BACKDROP_LAYER = 'relative';
/** The title and the meta row: the column's flex share, then its layout */
const WORDS_FRAME = 'min-w-0 max-md:w-full';
const WORDS_CLASS = 'flex min-w-0 flex-col items-start gap-3';
/** The overline is Home's kicker (`MomentLabel`), pinned top left */
const OVERLINE_PLACE = 'mb-auto self-start';

/**
 * The panel on the Card variant's insets (20, 16 on a phone), as padding:
 * it grows with its words and the week beside them
 */
const PANEL =
  'image-rim relative flex min-h-55 items-end overflow-hidden rounded-16 p-5 max-md:min-h-80 max-md:p-4';

/**
 * The Last scrobble panel, the Card variant (`TitleArt`) over the show's
 * backdrop: the overline top left; the title treatment, the episode and when
 * bottom left; `week` bottom right (under the meta row on a phone). It
 * doesn't say "marked": only marked plays are listed.
 */
export default function LastScrobble({
  episode,
  episodeTitle,
  heading = 'Last scrobble',
  season,
  show,
  watchedAt,
  week,
}: Readonly<{
  episode: number;
  episodeTitle?: string;
  /** The overline: Plex scrobbles, a sync only knows it was watched */
  heading?: string;
  season: number;
  show: LastShow;
  watchedAt: number;
  week?: ReactNode;
}>) {
  const code = episodeCode({ episodeNumber: episode, seasonNumber: season });
  const hover = episodeTitle ? `${code} ${episodeTitle}` : code;
  // The play, not the render: a refresh with the same play swaps nothing
  const play = `${show.title}-${code}-${watchedAt}`;
  const backdrop = show.backdrop ?? '';
  return (
    <div className={PANEL}>
      {/* the backdrop and its fade: one layer, clipped once by the corners */}
      <div aria-hidden="true" className={PICTURE_LAYER}>
        <CrossFade
          className={BACKDROP_LAYER}
          frame={BACKDROP_STACK}
          swapKey={backdrop}
        >
          {show.backdrop ? (
            <Image
              alt=""
              className={CARD_BACKDROP}
              fill
              sizes="(min-width: 768px) 720px, 100vw"
              src={show.backdrop}
            />
          ) : null}
        </CrossFade>
        {/* the Card's shade, and from md the Feature's side layer too (an
            override): the overline heads a stack that runs up the panel's
            left, over a bright still */}
        <TitleArtShade extra="side" variant="card" />
      </div>
      {/* the words sit at the foot, the overline top left on the panel's
          padding: the column spans the panel's height */}
      <div className="relative z-1 flex w-full items-end gap-5 self-stretch max-md:flex-col max-md:items-start max-md:gap-4">
        <div className="flex min-w-0 flex-1 flex-col justify-end gap-3 self-stretch max-md:w-full">
          <MomentLabel
            as="span"
            className={OVERLINE_PLACE}
            glyph={eyeGlyph}
            title={heading}
          />
          <CrossFade className={WORDS_CLASS} frame={WORDS_FRAME} swapKey={play}>
            <TitleArt src={show.logo} title={show.title} variant="card" />
            <MetaRow className="text-white/80 max-md:flex-col max-md:items-start max-md:gap-1">
              <span
                className="flex min-w-0 max-w-full items-center gap-2.5"
                title={hover}
              >
                <CodeBadge code={code} size="lane" />
                {episodeTitle ? (
                  <span className="min-w-0 truncate">{episodeTitle}</span>
                ) : null}
              </span>
              <MetaItem icon={clockGlyph}>
                <LocalMoment at={watchedAt} style="day-first" />
              </MetaItem>
            </MetaRow>
          </CrossFade>
        </div>
        {week}
      </div>
    </div>
  );
}
