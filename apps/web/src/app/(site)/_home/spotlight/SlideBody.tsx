'use client';

import Image from 'next/image';
import {
  type CSSProperties,
  memo,
  type SyntheticEvent,
  useCallback,
  useMemo,
  useState,
} from 'react';
import Badge from '@/components/ui/button/Badge';
import { PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import {
  calendarGlyph,
  seasonGlyph,
  tagGlyph,
  trendingGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import TileLink from '@/components/ui/tile/TileLink';
import { SIGNED_IN_ONLY, SIGNED_OUT_ONLY } from '@/components/ui/viewer/reveal';
import cn from '@/lib/cn';
import type { Slide } from '@/lib/home/slide';
import { SLIDE_BODY } from './slideFrame';

/** The rank's quiet outline label: 20px over the title on a phone (the stack's 12px gap + 8), 24px on desktop */
const RANK_LABEL = 'mb-2 md:mb-6';

import styles from './spotlight.module.css';

const LOGO_BOX =
  'block h-auto max-h-[70px] max-w-[260px] md:max-h-[150px] md:max-w-[460px]';

const LOGO_RATIO = '--logo-ratio';

/** The image's own width / height: the cap's box before an unknown ratio loads */
const INTRINSIC_RATIO = 920 / 300;

/**
 * The logo's box is held from its first paint, so the lines under it never
 * move: the cap's width at the API's ratio (the size a w500 logo loads at),
 * else at the image's intrinsic one. A file smaller than the cap keeps its
 * natural size inside the held box (`object-scale-down`), never stretched.
 * Without the API's ratio the box is released once the file loads
 * (`releaseLogoBox`): its natural size decides, as no ratio was promised.
 */
const LOGO_HELD = `${LOGO_BOX} aspect-(--logo-ratio) w-[min(260px,calc(70px*var(--logo-ratio)))] md:w-[min(460px,calc(150px*var(--logo-ratio)))]`;

const LOGO = `${LOGO_HELD} object-scale-down object-bottom md:object-bottom-left`;

/** A failed logo: the title in the logo's held box */
const LOGO_FALLBACK = cn(
  LOGO_HELD,
  'flex items-end justify-center md:justify-start',
);

// without the ratio, both held rules resolve to `auto`: the file's size
const releaseLogoBox = (event: SyntheticEvent<HTMLImageElement>) => {
  event.currentTarget.style.removeProperty(LOGO_RATIO);
};

/** Hidden until the pre-paint rule shows it to a signed-in viewer */
const HOOK_GHOST = cn('hidden', PULSE);
const HOOK_GHOST_LINE = 'h-[1lh] max-md:justify-center';
const SIGNED_IN = { [SIGNED_IN_ONLY]: '' };
const SIGNED_OUT = { [SIGNED_OUT_ONLY]: '' };

const TITLE_LINK =
  'pointer-events-auto block rounded-4 transition-opacity duration-200 hover:opacity-85 active:opacity-70';

/**
 * The logo links to the show; the rest of the text lets clicks through to the
 * artwork's link behind it. A switch fades the new text in over 600ms while the
 * old one fades out over the first 300ms (in step with the backdrop and the
 * page colour); the old one is inert meanwhile. Memoised: the carousel renders
 * on every pause, hover and dot press, which change no slide's text.
 */
function SlideBody({
  entering = false,
  hook,
  hookPending = false,
  label,
  leaving = false,
  slide,
}: Readonly<{
  /** fading in: the slide just switched to */
  entering?: boolean;
  /** the hook line, or the viewer's personal line; '' leaves it out */
  hook: string;
  /**
   * A signed-in viewer's own line is on its way: the display cookie picks,
   * before paint, a ghost (signed in) or the hook (signed out), so the line
   * is never swapped in view
   */
  hookPending?: boolean;
  label: string;
  /** fading out under the slide switched to */
  leaving?: boolean;
  slide: Slide;
}>) {
  const metaClasses = cn(
    'justify-center gap-3 md:justify-start md:gap-4',
    (hook || hookPending) && 'md:mb-4',
  );
  const titleClasses = slide.logo ? 'm-0 md:mb-6' : 'm-0 md:mb-2';

  const [failed, setFailed] = useState<string | null>(null);
  const markFailed = useCallback(() => setFailed(slide.logo), [slide.logo]);
  const logoStyle = useMemo(
    () =>
      ({
        [LOGO_RATIO]: slide.logoRatio ?? INTRINSIC_RATIO,
      }) as CSSProperties,
    [slide.logoRatio],
  );

  const bodyClasses = cn(
    SLIDE_BODY,
    leaving ? styles.leaving : entering && styles.fadeIn,
  );
  const hidden = leaving || undefined;

  return (
    <div
      aria-hidden={hidden}
      aria-label={label}
      aria-roledescription="slide"
      className={bodyClasses}
      inert={leaving}
      role="group"
    >
      <Badge className={RANK_LABEL} variant="label">
        <Icon className="size-3" glyph={trendingGlyph} size={12} />
        {slide.rank}
      </Badge>
      <h2 className={titleClasses}>
        <TileLink
          backdrop={slide.backdrop}
          className={TITLE_LINK}
          draggable={false}
          href={slide.href}
        >
          {slide.logo && failed === slide.logo ? (
            <span className={LOGO_FALLBACK} style={logoStyle}>
              <span className="line-clamp-1 font-display text-display text-white md:line-clamp-2">
                {slide.title}
              </span>
            </span>
          ) : slide.logo ? (
            <Image
              alt={slide.title}
              className={LOGO}
              // The 460 × 150 cap at 2×; CSS holds the box (`LOGO_HELD`)
              height={300}
              loading="eager"
              onError={markFailed}
              onLoad={slide.logoRatio ? undefined : releaseLogoBox}
              src={slide.logo}
              style={logoStyle}
              // Natural size, capped (auto width/height): a
              // srcset's width descriptors would shrink it. The API's w500 is
              // the loader's cap for logos anyway.
              unoptimized
              width={920}
            />
          ) : (
            <span className="block font-display text-display text-white md:leading-[70px]">
              {slide.title}
            </span>
          )}
        </TileLink>
      </h2>
      <MetaRow className={metaClasses}>
        <MetaItem icon={calendarGlyph}>{slide.year}</MetaItem>
        <MetaItem icon={seasonGlyph}>{slide.seasons}</MetaItem>
        <MetaItem icon={tagGlyph} shrink>
          {slide.genre}
        </MetaItem>
      </MetaRow>
      {hookPending ? (
        <p className="m-0 max-w-full truncate text-body text-white/80">
          {hook ? <span {...SIGNED_OUT}>{hook}</span> : null}
          {/* the shared ghost line, one line tall: the text that lands takes its place */}
          <span {...SIGNED_IN} aria-hidden className={HOOK_GHOST}>
            <TextLine className={HOOK_GHOST_LINE} width="w-72 max-w-full" />
          </span>
        </p>
      ) : hook ? (
        <p className="m-0 max-w-full truncate text-body text-white/80">
          {hook}
        </p>
      ) : null}
    </div>
  );
}

const MemoSlideBody = memo(SlideBody);
MemoSlideBody.displayName = 'SlideBody';

export default MemoSlideBody;
