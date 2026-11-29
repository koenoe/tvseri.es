import Image from 'next/image';
import { Ghost, PULSE, TextLine } from '@/components/ui/ghost/ghosts';
import {
  calendarGlyph,
  clockGlyph,
  historyGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { pictureShade } from '@/components/ui/picture/pictureShade';
import { PICTURE_LAYER } from '@/components/ui/picture/pictureSurface';
import SectionHead from '@/components/ui/section/SectionHead';
import CardRim from '@/components/ui/tile/CardRim';
import TileLink from '@/components/ui/tile/TileLink';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';

import { getSpotlight, isUnavailable } from '@/lib/stats/loaders';
import StatsUnavailable from '../../../_components/StatsUnavailable';
import type { SectionProps } from '../types';
import { type SpotlightCard, spotlightCard } from './model';

const CARD_ART = titleArt({ variant: 'card' });

const GLASS =
  'bg-white/5 backdrop-blur-[12px] shadow-[inset_0_7px_14px_0_rgb(255_255_255/0.03),inset_0_0.5px_0.5px_0_rgb(255_255_255/0.06),inset_0_0.25px_0.25px_0_rgb(255_255_255/0.12),0_10px_15px_-3px_rgb(0_0_0/0.1),0_4px_6px_-4px_rgb(0_0_0/0.1)]';

/**
 * One backdrop card (`First watch` / `Last watch`), the Card variant
 * (`TitleArt`): the backdrop under its shade, the title treatment, the
 * episode badge and title, "Sat Jan 4" and the runtime. The whole card links
 * to the show. 300 tall, also on a phone, where it is full width (as the
 * landing's Start here tile).
 */
const LABEL_PILL = `absolute top-4 left-4 z-3 flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 font-medium text-caption text-white/80 ${GLASS}`;

function SpotlightArticle({
  card,
  label,
}: Readonly<{ card: SpotlightCard; label: string }>) {
  return (
    <article className="relative h-75 overflow-hidden rounded-12 shadow-[0_10px_15px_-3px_rgb(0_0_0/0.1),0_4px_6px_-4px_rgb(0_0_0/0.1)]">
      <TileLink
        aria-label={card.label}
        className="absolute inset-0"
        href={card.href}
      >
        {/* the backdrop and its fade: one layer, clipped once by the corners */}
        <span
          aria-hidden
          className={PICTURE_LAYER}
          style={pictureShade(card.color ?? undefined)}
        >
          {card.backdrop ? (
            <Image
              alt=""
              className={CARD_ART.backdrop}
              fill
              loading="lazy"
              sizes="(min-width: 768px) 50vw, 100vw"
              src={card.backdrop}
            />
          ) : null}
          <TitleArtShade variant="card" />
        </span>
        <TitleArtFoot variant="card">
          <TitleArt src={card.logo} title={card.title} variant="card" />
          <span className="flex w-full min-w-0 flex-col gap-2">
            <span className="flex min-w-0 items-center gap-3 whitespace-nowrap">
              <span className="inline-flex h-6 min-w-[54px] shrink-0 items-center justify-center rounded-6 bg-white/10 px-1.5 font-medium text-caption tabular-nums">
                {card.code}
              </span>
              <span className="truncate font-semibold text-body">
                {card.episodeTitle}
              </span>
            </span>
            <MetaRow>
              <MetaItem icon={calendarGlyph}>{card.date}</MetaItem>
              <MetaItem icon={clockGlyph}>{card.duration}</MetaItem>
            </MetaRow>
          </span>
        </TitleArtFoot>
      </TileLink>
      <CardRim />
      <span className={LABEL_PILL}>
        <Icon glyph={historyGlyph} size={13} />
        {label}
      </span>
    </article>
  );
}

/** "First and last": how the year opened and closed, from `getSpotlight` */
export default async function FirstAndLast({ user, year }: SectionProps) {
  const spotlight = await getSpotlight(user.id, year);
  if (isUnavailable(spotlight)) {
    return (
      <StatsUnavailable
        placeholder={<FirstAndLastSkeleton />}
        title={'First and last'}
      />
    );
  }
  if (!spotlight.first && !spotlight.last) {
    return null;
  }
  const first = spotlight.first ? spotlightCard(spotlight.first) : null;
  const last = spotlight.last ? spotlightCard(spotlight.last) : null;
  return (
    <section
      aria-labelledby="first-last-title"
      className="flex min-w-0 flex-col gap-6"
    >
      <SectionHead id="first-last-title" title="First and last" />
      <div className="flex flex-col gap-6 md:grid md:grid-cols-2 md:items-stretch md:gap-5">
        {first ? <SpotlightArticle card={first} label="First watch" /> : null}
        {last ? <SpotlightArticle card={last} label="Last watch" /> : null}
      </div>
    </section>
  );
}

/**
 * One card while it streams: the flat panel, the chip in the label's place,
 * then in the Card variant's foot the logo's box, the episode and date lines
 */
function FirstLastCardGhost() {
  return (
    <div className={CARD_GHOST}>
      <Ghost className={CHIP_GHOST} />
      <TitleArtFoot variant="card">
        <Ghost className={LOGO_GHOST} />
        <span className="flex flex-col gap-2">
          <TextLine className="text-body-sm" width="w-40" />
          <TextLine className="text-meta" width="w-32" />
        </span>
      </TitleArtFoot>
    </div>
  );
}

const CARD_GHOST = cn('relative h-75 rounded-12 bg-black/22', PULSE);
/** The label pill's place: 32 tall, 16 in */
const CHIP_GHOST = 'absolute top-4 left-4 h-8 w-28 rounded-full';
const LOGO_GHOST = cn(CARD_ART.logo.box, 'rounded-8');

/** Two cards of 300px: side by side from md, stacked 24px apart on a phone */
export function FirstAndLastSkeleton() {
  return (
    <section
      aria-busy
      aria-label="First and last"
      className="flex min-w-0 flex-col gap-6"
    >
      <SectionHead id="first-last-skeleton" title="First and last" />
      <div className="flex flex-col gap-6 md:grid md:grid-cols-2 md:gap-5">
        <FirstLastCardGhost />
        <FirstLastCardGhost />
      </div>
    </section>
  );
}
