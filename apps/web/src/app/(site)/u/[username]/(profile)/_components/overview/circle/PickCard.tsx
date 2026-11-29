import { isHexColor } from '@tvseri.es/schemas';
import Image from 'next/image';
import type { CSSProperties } from 'react';
import { LazyShowRemote } from '@/components/remote/LazyRemote';
import { calendarGlyph, seasonGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import TileLink from '@/components/ui/tile/TileLink';
import TitleArt, { TitleArtFoot } from '@/components/ui/title/TitleArt';
import showPath from '@/lib/routing/showPath';
import { pickReason, seasonsAndEpisodes } from '../../../_lib/circleCopy';
import type { LoadedPick } from './loadCircle';
import PersonChip from './PersonChip';

const DEFAULT_INK = '#111a1d';

/** The backdrop colour as a card tint; anything that is not a hex colour falls back */
const inkOf = (backdropColor: string | undefined) =>
  isHexColor(backdropColor) ? backdropColor : DEFAULT_INK;

const tint = (ink: string, percent: number) =>
  `color-mix(in srgb, ${ink} ${percent}%, transparent)`;

/**
 * The words: the Feature variant's foot (`TitleArt`), but from xl only as
 * wide as the ink left of the picture (an override): there the picture
 * fills the card's right and the words stay on the ink. Its ghost uses the
 * same.
 */
export const PICK_WORDS_INSET = 'xl:right-auto xl:w-[504px]';

/**
 * One pick of From your circle, the Feature variant (`TitleArt`): the
 * backdrop fading in from the right, the title treatment, the meta line, why
 * it is here and who picked it. The whole card is one link; the ⋯ (the
 * show's Remote) sits above it.
 */
export default function PickCard({
  eager,
  loaded,
  sizes,
}: Readonly<{
  eager: boolean;
  loaded: LoadedPick;
  /** the backdrop's rendered width: the row's card or the whole row (`PICK_SIZES`) */
  sizes: string;
}>) {
  const { pick, series } = loaded;
  const href = showPath(series.id, series.slug);
  const ink = inkOf(series.backdropColor);
  const year = series.firstAirDate.slice(0, 4);
  const size = seasonsAndEpisodes(
    series.numberOfSeasons,
    series.numberOfEpisodes,
  );
  // The card's own shade, in its ink (an override of the Feature's): the
  // picture sits right of the words, masked in from the left, so the shade
  // tints the ink around it rather than rising under the logo
  const shade: CSSProperties = {
    background: `linear-gradient(0deg, rgb(10 13 14 / 0.3) 0, transparent 186px), linear-gradient(270deg, ${tint(ink, 0)} 0%, ${tint(ink, 63)} 60%, ${tint(ink, 70)} 100%), radial-gradient(${tint(ink, 0)} 0%, ${tint(ink, 70)} 100%)`,
  };
  const tinted: CSSProperties = { backgroundColor: ink };
  const historyHref = `${href}?history`;
  return (
    <article
      aria-label={series.title}
      className="absolute inset-0"
      style={tinted}
    >
      {/* the backdrop and its tint: one layer, clipped once by the stage's
          corners */}
      <span aria-hidden="true" className={PICTURE_LAYER}>
        {series.backdropImage ? (
          <span className="absolute inset-y-0 right-0 left-0 xl:left-[22%]">
            <Image
              alt=""
              className="object-cover object-top [mask-image:linear-gradient(90deg,transparent_0,#000_35%)]"
              fill
              loading={eager ? 'eager' : 'lazy'}
              sizes={sizes}
              src={series.backdropImage}
            />
          </span>
        ) : null}
        <span className="absolute inset-0" style={shade} />
      </span>
      <TileLink
        aria-label={series.title}
        className="absolute inset-0 z-1"
        href={href}
      />
      <TitleArtFoot
        as="div"
        inset={PICK_WORDS_INSET}
        passThrough
        variant="feature"
      >
        <TitleArt
          as="h3"
          src={series.titleTreatmentImage}
          title={series.title}
          variant="feature"
        />
        <div className="flex max-w-full flex-col items-start">
          <MetaRow className="max-w-full gap-3.5" fit="drop">
            <MetaItem icon={calendarGlyph}>{year}</MetaItem>
            <MetaItem icon={seasonGlyph}>{size}</MetaItem>
          </MetaRow>
          <p className="mt-[18px] mb-0 text-body text-white/80">
            {pickReason(pick)}
          </p>
          <div className="mt-3.5 flex flex-wrap gap-2">
            {pick.people.map((person) => (
              <PersonChip key={person.id} person={person} />
            ))}
          </div>
        </div>
      </TitleArtFoot>
      <div className="absolute top-4 right-4 z-4">
        <LazyShowRemote
          hasAired
          historyHref={historyHref}
          seriesId={series.id}
          seriesName={series.title}
          size={32}
        />
      </div>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-6 rounded-14 shadow-[var(--shadow-image-rim),inset_0_0_90px_rgb(0_0_0/0.3)]"
        data-hairline
      />
    </article>
  );
}
