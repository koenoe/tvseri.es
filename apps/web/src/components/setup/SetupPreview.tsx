import { LOGO_MARK_PATH, LOGO_MARK_VIEWBOX } from '@tvseri.es/constants';
import type { AppSetupService, SetupPart } from '@tvseri.es/schemas';
import Image from 'next/image';
import { arrowRightGlyph, checkGlyph } from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import ServiceIcon, {
  type ServiceIconLayout,
} from '@/components/ui/service/ServiceIcon';
import cn from '@/lib/cn';
import { isTmdbImage } from '@/lib/media/isTmdbImage';
import { SETUP_COPY } from '@/lib/welcome/copy';
import SetupWireDots from './SetupWireDots';
import {
  ADDRESS_CHECK,
  ADDRESS_COLUMN,
  ADDRESS_HANDLE,
  ADDRESS_NOTE,
  ADDRESS_PILL,
  ADDRESS_PREFIX,
  FAN_CENTER,
  FAN_FRAME,
  FAN_LEFT,
  FAN_POSTER,
  FAN_RIGHT,
  FAN_SLOT,
  HISTORY_HOME,
  HISTORY_ROW,
  HISTORY_STACK,
  HISTORY_STACKED,
  STAGE_GRID,
  STAGE_TILE,
  WIRE,
  WIRE_ARROW,
} from './setupStage';

/**
 * A service in the stage: its TMDB logo at the Connected apps card's tile
 * size and corners, lifted off the card. Lazy (next/image's default), never
 * eager: the stage is hidden on a phone, so a phone never fetches them
 */
const STAGE_LOGO: ServiceIconLayout = {
  className: cn(STAGE_TILE, 'shadow-[0_12px_24px_-12px_rgb(0_0_0/0.7)]'),
  size: 60,
};

/** The grid's first row draws full; the second steps back, unless it holds the member's own */
const SUBTLE_FROM = 3;

const STEP_AURA: Readonly<Record<SetupPart, string>> = {
  history:
    'bg-[radial-gradient(440px_260px_at_72%_48%,rgb(0_100_255/0.24),transparent_64%),radial-gradient(360px_220px_at_84%_58%,rgb(0_255_255/0.2),transparent_64%)]',
  services:
    'bg-[radial-gradient(460px_260px_at_78%_46%,rgb(229_9_20/0.22),transparent_64%),radial-gradient(420px_260px_at_64%_88%,rgb(0_120_255/0.22),transparent_64%)]',
  username:
    'bg-[radial-gradient(440px_260px_at_78%_50%,rgb(0_255_255/0.22),transparent_64%),radial-gradient(360px_240px_at_62%_85%,rgb(110_130_255/0.16),transparent_64%)]',
  watched:
    'bg-[radial-gradient(460px_260px_at_78%_48%,rgb(255_0_128/0.18),transparent_64%),radial-gradient(420px_260px_at_64%_85%,rgb(0_255_255/0.16),transparent_64%)]',
  watching:
    'bg-[radial-gradient(460px_260px_at_78%_48%,rgb(0_255_255/0.2),transparent_64%),radial-gradient(420px_260px_at_64%_85%,rgb(90_145_255/0.16),transparent_64%)]',
};

/**
 * Only where the stage shows (the card's 680px and up): a lazy image that
 * isn't displayed is never fetched, so phones don't load it; they keep the
 * step's colour aura
 */
const POSTER_AURA_IMG =
  'absolute -top-[35%] -right-[8%] hidden h-[170%] w-[72%] object-cover opacity-72 blur-[52px] brightness-[0.72] saturate-[1.75] [mask-image:radial-gradient(ellipse_75%_85%_at_76%_50%,#000_10%,transparent_74%)] @[680px]:block';

/** The fan's centre poster's size: the aura is that poster blurred, so one download serves both */
const CENTER_POSTER_SIZES = '104px';

const ADDRESS_PILL_LOOK = cn(
  ADDRESS_PILL,
  'bg-white/7 shadow-[inset_0_0_0_1px_rgb(0_255_255/0.34),0_14px_30px_-10px_rgb(0_0_0/0.65)] backdrop-blur-md',
);
const ADDRESS_PREFIX_LOOK = cn(ADDRESS_PREFIX, 'text-white/60');
const ADDRESS_HANDLE_LOOK = cn(ADDRESS_HANDLE, 'text-white');
const ADDRESS_CHECK_LOOK = cn(ADDRESS_CHECK, 'bg-cyan/16 text-cyan');
const ADDRESS_NOTE_LOOK = cn(ADDRESS_NOTE, 'text-white/60');
const WIRE_LOOK = cn(WIRE, 'text-cyan');
const HISTORY_HOME_LOOK = cn(
  HISTORY_HOME,
  'bg-white/9 text-white shadow-[inset_0.5px_0.5px_0.5px_rgb(255_255_255/0.25),inset_0_0_0_1px_rgb(0_255_255/0.4),0_14px_28px_-8px_rgb(0_0_0/0.72)]',
);

const FAN_BASE = cn(
  FAN_POSTER,
  'image-rim bg-ground-deep shadow-[0_16px_32px_-10px_rgb(0_0_0/0.85)]',
);

/**
 * Variant 2 Poster Colour Aura: on Watching/Watched, a deeply blurred copy of
 * the center poster blooms softly across the right half of the `BAR_GLASS`
 * card; on other steps (or when no poster loaded), a matching brand/cyan aura
 * glows softly in the same spot.
 */
export function SetupAura({
  next,
  posters,
}: Readonly<{
  next: SetupPart;
  posters: ReadonlyArray<string>;
}>) {
  const heroPoster =
    (next === 'watching' || next === 'watched') && posters[0]
      ? posters[0]
      : null;
  const heroUnoptimized = heroPoster ? !isTmdbImage(heroPoster) : undefined;
  // with the poster's bloom, the step's colour is the phone's aura only
  const stepAuraClass = cn(
    'absolute inset-0 opacity-90',
    STEP_AURA[next],
    heroPoster && '@[680px]:hidden',
  );

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    >
      {heroPoster ? (
        // lazy (next/image's default), never eager: it is decoration, and
        // eager would fetch it where it's hidden
        <Image
          alt=""
          className={POSTER_AURA_IMG}
          height={156}
          sizes={CENTER_POSTER_SIZES}
          src={heroPoster}
          unoptimized={heroUnoptimized}
          width={104}
        />
      ) : null}
      <div className={stepAuraClass} />
    </div>
  );
}

function StageLogo({ service }: Readonly<{ service: AppSetupService }>) {
  return <ServiceIcon alt="" layout={STAGE_LOGO} logo={service.logo} />;
}

/** The member's own services ticked, else the region's most popular (the server's pick) */
function ServicesStage({
  services,
}: Readonly<{ services: ReadonlyArray<AppSetupService> }>) {
  if (services.length === 0) {
    return null;
  }
  return (
    <div className={STAGE_GRID}>
      {services.map((service, index) => {
        const subtle = !service.picked && index >= SUBTLE_FROM;
        const wrapClass = cn('relative', subtle && 'opacity-55');
        return (
          <div className={wrapClass} key={service.id}>
            <StageLogo service={service} />
            {service.picked ? (
              <span className="absolute -top-1 -right-1 grid size-4.5 place-items-center rounded-full bg-white text-ink shadow-[0_3px_8px_rgb(0_0_0/0.55)]">
                <Icon glyph={checkGlyph} size={11} />
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function PosterFanStage({
  mode,
  posters,
}: Readonly<{
  mode: 'watched' | 'watching';
  posters: ReadonlyArray<string>;
}>) {
  const [center, left, right] = posters;
  if (!center) {
    return null;
  }
  const centerClass = cn(
    FAN_BASE,
    FAN_CENTER,
    mode === 'watching'
      ? 'shadow-[inset_0_0_0_1px_rgb(0_255_255/0.42),0_20px_38px_-10px_rgb(0_0_0/0.92)]'
      : 'shadow-[inset_0_0_0_1px_rgb(255_255_255/0.24),0_20px_38px_-10px_rgb(0_0_0/0.92)]',
  );
  const sideLeftClass = cn(FAN_BASE, FAN_LEFT, 'opacity-90');
  const sideRightClass = cn(FAN_BASE, FAN_RIGHT, 'opacity-90');

  const leftUnoptimized = left ? !isTmdbImage(left) : undefined;
  const rightUnoptimized = right ? !isTmdbImage(right) : undefined;
  const centerUnoptimized = !isTmdbImage(center);

  return (
    <div className={FAN_FRAME}>
      {left ? (
        <div className={sideLeftClass} data-slot={FAN_SLOT.left}>
          <Image
            alt=""
            className="size-full object-cover"
            height={138}
            sizes="92px"
            src={left}
            unoptimized={leftUnoptimized}
            width={92}
          />
        </div>
      ) : null}
      {right ? (
        <div className={sideRightClass} data-slot={FAN_SLOT.right}>
          <Image
            alt=""
            className="size-full object-cover"
            height={138}
            sizes="92px"
            src={right}
            unoptimized={rightUnoptimized}
            width={92}
          />
        </div>
      ) : null}
      <div className={centerClass} data-slot={FAN_SLOT.center}>
        <Image
          alt=""
          className="size-full object-cover"
          height={156}
          sizes={CENTER_POSTER_SIZES}
          src={center}
          unoptimized={centerUnoptimized}
          width={104}
        />
        {mode === 'watching' ? (
          <>
            <span className="absolute top-1.5 left-1.5 rounded-6 bg-[rgb(14_19_20/0.8)] px-1.5 py-0.5 text-overline leading-none font-bold text-cyan tabular-nums shadow-[inset_0_0_0_1px_rgb(0_255_255/0.35)] backdrop-blur-sm">
              {SETUP_COPY.preview.code}
            </span>
            <span className="absolute inset-x-0 bottom-0 flex h-[42%] flex-col justify-end bg-[linear-gradient(180deg,transparent,rgb(12_16_17/0.92))] p-2">
              <span className="block h-[3px] overflow-hidden rounded-full bg-white/20">
                <span className="block h-full w-2/3 rounded-full bg-cyan" />
              </span>
            </span>
          </>
        ) : (
          <span className="absolute top-1.5 right-1.5 grid size-5.5 place-items-center rounded-full bg-white text-ink shadow-[0_3px_10px_rgb(0_0_0/0.65)]">
            <Icon glyph={checkGlyph} size={12} />
          </span>
        )}
      </div>
    </div>
  );
}

function UsernameStage({ handle }: Readonly<{ handle: string | null }>) {
  const shownHandle = handle || SETUP_COPY.preview.you;
  return (
    <div className={ADDRESS_COLUMN}>
      <div className={ADDRESS_PILL_LOOK}>
        <span className={ADDRESS_PREFIX_LOOK}>
          {SETUP_COPY.preview.address}
        </span>
        <span className={ADDRESS_HANDLE_LOOK}>{shownHandle}</span>
        <span className={ADDRESS_CHECK_LOOK}>
          <Icon glyph={checkGlyph} size={11} />
        </span>
      </div>
      <span className={ADDRESS_NOTE_LOOK}>{SETUP_COPY.preview.available}</span>
    </div>
  );
}

/** The services that bring history in (the server's pick), flowing into tvseri.es */
function HistoryStage({
  services,
}: Readonly<{ services: ReadonlyArray<AppSetupService> }>) {
  return (
    <div className={HISTORY_ROW}>
      {services.length > 0 ? (
        <div className={HISTORY_STACK}>
          {services.map((service, index) => {
            const stackClass = HISTORY_STACKED[index] ?? 'relative';
            return (
              <div className={stackClass} key={service.id}>
                <StageLogo service={service} />
              </div>
            );
          })}
        </div>
      ) : null}

      <div className={WIRE_LOOK}>
        <SetupWireDots />
        <Icon glyph={arrowRightGlyph} size={WIRE_ARROW} />
      </div>

      <div className={HISTORY_HOME_LOOK}>
        <svg
          aria-hidden="true"
          className="size-6 @[820px]:size-6.5"
          fill="currentColor"
          viewBox={LOGO_MARK_VIEWBOX}
        >
          <g transform="scale(1 -1)">
            <path d={LOGO_MARK_PATH} />
          </g>
        </svg>
        <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-cyan text-ink shadow-[0_3px_10px_rgb(0_0_0/0.6)]">
          <Icon glyph={checkGlyph} size={11} />
        </span>
      </div>
    </div>
  );
}

/** Right-hand preview stage for Finish setting up (hidden on narrow phones) */
export function SetupStage({
  handle,
  next,
  posters,
  services,
}: Readonly<{
  handle: string | null;
  next: SetupPart;
  posters: ReadonlyArray<string>;
  services: ReadonlyArray<AppSetupService>;
}>) {
  switch (next) {
    case 'services':
      return <ServicesStage services={services} />;
    case 'watching':
      return <PosterFanStage mode="watching" posters={posters} />;
    case 'watched':
      return <PosterFanStage mode="watched" posters={posters} />;
    case 'username':
      return <UsernameStage handle={handle} />;
    case 'history':
      return <HistoryStage services={services} />;
  }
}
