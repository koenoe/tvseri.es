import { Ghost, TextLine } from '@/components/ui/ghost/ghosts';
import {
  linkGlyph,
  plusGlyph,
  variantWalletGlyph,
} from '@/components/ui/icon/glyphs';
import Icon from '@/components/ui/icon/Icon';
import type { Glyph } from '@/components/ui/icon/types';
import ServiceIcon, {
  type ServiceIconLayout,
} from '@/components/ui/service/ServiceIcon';
import { isUnavailable } from '@/lib/cache/unavailable';
import cn from '@/lib/cn';
import { getProviders } from '@/lib/stats/loaders';
import {
  buildServices,
  type ServiceStatus,
  serviceStatusWords,
  type UnusedService,
  type UsedService,
} from '@/lib/stats/servicesModel';
import StatsUnavailable from '../../../_components/StatsUnavailable';
import type { SectionProps } from '../types';
import Lane, { LaneGhost } from '../ui/Lane';

type Chip = Readonly<{
  /** In the profile's services: filled; otherwise an outline */
  filled: boolean;
  glyph: Glyph;
  /** Desktop text */
  label: string;
  /** Phone text */
  short: string;
}>;

const GLYPH: Readonly<Record<ServiceStatus | 'unused', Glyph>> = {
  listed: variantWalletGlyph,
  synced: linkGlyph,
  unlisted: plusGlyph,
  unused: variantWalletGlyph,
};

const chipFor = (status: ServiceStatus | 'unused', username: string): Chip => {
  const words = serviceStatusWords(status, username);
  return {
    filled: status === 'synced' || status === 'listed',
    glyph: GLYPH[status],
    label: words.long,
    short: words.short,
  };
};

const LOGO: ServiceIconLayout = {
  className: 'block size-[26px] shrink-0 rounded-6',
  size: 26,
};

function ServiceLogo({
  logo,
  name,
}: Readonly<{ logo: string | null; name: string }>) {
  if (!logo) {
    return (
      <span aria-hidden className="block size-[26px] rounded-6 bg-white/8" />
    );
  }
  return (
    <ServiceIcon
      alt={name}
      layout={LOGO}
      loading="lazy"
      logo={logo}
      title={name}
    />
  );
}

const SHOWS_CLASS = cn(
  'w-16 text-right text-caption tabular-nums',
  'text-white/60',
);

/**
 * From md the rows share one grid, so the status column is as wide as its
 * longest pill whatever the username, and the bars still line up. Where that
 * leaves the bar too little, the pill's words get the ellipsis. The first
 * column holds the row's own 8px beside the 28px logo.
 */
const ROWS_CLASS =
  'flex flex-col max-md:gap-4 md:grid md:grid-cols-[36px_minmax(0,230px)_minmax(120px,1fr)_minmax(0,max-content)] md:gap-x-3.5';

const MORE_SUFFIX = /^(.*?)( and [\d,]+ more)$/;

/**
 * The names are built to fit (`seriesLine`); if the real font is wider than the
 * estimate it is the names that get the ellipsis, so "and 30 more" is never the
 * part cut off.
 */
function NamesLine({
  className,
  line,
}: Readonly<{ className: string; line: string }>) {
  const parts = MORE_SUFFIX.exec(line);
  if (!parts) {
    const truncateClass = cn('truncate', className);
    return <span className={truncateClass}>{line}</span>;
  }
  const lineClass = cn('flex min-w-0', className);
  return (
    <span className={lineClass}>
      <span className="truncate">{parts[1]}</span>
      <span className="shrink-0 whitespace-pre">{parts[2]}</span>
    </span>
  );
}

function ChipView({ chip, dim }: Readonly<{ chip: Chip; dim: boolean }>) {
  const classes = cn(
    'inline-flex h-[22px] min-w-0 items-center gap-[5px] whitespace-nowrap rounded-full px-2 font-medium text-caption',
    chip.filled
      ? 'bg-white/8 text-white/80'
      : 'text-white/60 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18)]',
    dim && 'text-white/60',
  );
  return (
    <span className={classes}>
      <Icon className="hidden shrink-0 md:block" glyph={chip.glyph} size={11} />
      <span className="hidden truncate md:block">{chip.label}</span>
      <span className="md:hidden">{chip.short}</span>
    </span>
  );
}

/** `dim` fades a service that was listed but not used. */
function ServiceRow({
  bar,
  chip,
  dim,
  line,
  logo,
  name,
  shows,
  strong,
}: Readonly<{
  bar: number;
  chip: Chip;
  dim: boolean;
  line: string | null;
  logo: string | null;
  name: string;
  /** "33 series", "No series" */
  shows: string;
  /** A fuller bar: a synced or a listed service */
  strong: boolean;
}>) {
  const rowClass =
    'group/svr grid grid-cols-[26px_minmax(0,1fr)_auto] items-center gap-3 border-white/6 border-t py-2.5 md:col-span-full md:min-h-14 md:grid-cols-subgrid md:gap-3.5 md:rounded-10 md:border-t-0 md:px-2 md:py-0 md:transition-colors md:duration-150 md:hover:bg-white/5';
  const textTone = 'text-white/60';
  const fill = cn(
    'absolute inset-y-0 left-0 rounded-2 transition-colors duration-150 group-hover/svr:bg-white!',
    strong ? 'bg-white/55' : 'bg-white/25',
  );
  const fillStyle = { width: `${bar}%` };
  const phoneLine = dim && line ? line : shows;
  const nameClass = cn(
    'whitespace-nowrap font-semibold text-body-sm',
    dim && 'text-white/60',
  );
  const namesLineClass = cn('text-caption', textTone, 'max-md:hidden');
  const phoneLineClass = cn('truncate text-caption md:hidden', textTone);
  const trackClass = cn(
    'relative h-1 flex-1 rounded-2 bg-white/6',
    dim && 'opacity-55',
  );
  return (
    <div className={rowClass}>
      <div className={dim ? 'opacity-55' : undefined}>
        <ServiceLogo logo={logo} name={name} />
      </div>
      <span className="flex min-w-0 flex-col gap-0.5 md:gap-1">
        <b className={nameClass}>{name}</b>
        {line ? <NamesLine className={namesLineClass} line={line} /> : null}
        <span className={phoneLineClass}>{phoneLine}</span>
      </span>
      <span className="hidden min-w-0 items-center gap-3 md:flex">
        <span className={trackClass}>
          <i className={fill} style={fillStyle} />
        </span>
        <span className={SHOWS_CLASS}>{shows}</span>
      </span>
      <span className="flex min-w-0 justify-end">
        <ChipView chip={chip} dim={dim} />
      </span>
    </div>
  );
}

function UsedRow({
  service,
  username,
}: Readonly<{ service: UsedService; username: string }>) {
  const chip = chipFor(service.status, username);
  const strong = service.status !== 'unlisted';
  return (
    <ServiceRow
      bar={service.bar}
      chip={chip}
      dim={false}
      line={service.line}
      logo={service.logo}
      name={service.name}
      shows={service.shows}
      strong={strong}
    />
  );
}

function UnusedRow({
  service,
  username,
}: Readonly<{ service: UnusedService; username: string }>) {
  const chip = chipFor('unused', username);
  return (
    <ServiceRow
      bar={0}
      chip={chip}
      dim
      line={service.line}
      logo={service.logo}
      name={service.name}
      shows="No series"
      strong={false}
    />
  );
}

export default async function Services({ user, year }: SectionProps) {
  const providers = await getProviders(user.id, year);
  if (isUnavailable(providers)) {
    return (
      <StatsUnavailable placeholder={<ServicesSkeleton />} title={'Services'} />
    );
  }
  const { count, unused, used } = buildServices(
    providers,
    user.watchProviders,
    year,
  );
  if (used.length === 0) {
    return null;
  }
  const note = (
    <span className="ml-auto hidden text-caption text-white/60 md:block">
      By series; listed services that weren’t used are dimmed
    </span>
  );
  return (
    <Lane
      aside={note}
      badge={count}
      className="gap-4 p-4 md:p-[18px]"
      id="services-title"
      title="Services"
    >
      <div className={ROWS_CLASS}>
        {used.map((service) => (
          <UsedRow
            key={service.key}
            service={service}
            username={user.username}
          />
        ))}
        {unused.map((service) => (
          <UnusedRow
            key={service.key}
            service={service}
            username={user.username}
          />
        ))}
      </div>
    </Lane>
  );
}

const SERVICE_GHOSTS = Array.from({ length: 9 }, (_, n) => n);

/** The lane with nine rows: 56px each (67px plus 16 apart on a phone) */
export function ServicesSkeleton() {
  return (
    <LaneGhost className="h-[803px] md:h-[580px]" title="Services">
      {SERVICE_GHOSTS.map((n) => (
        <span className="flex shrink-0 items-center gap-3" key={n}>
          <Ghost className="size-8 shrink-0 rounded-6" />
          <span className="flex w-40 flex-col">
            <TextLine className="text-body-sm" width="w-20" />
            <TextLine className="text-caption" width="w-32" />
          </span>
          <Ghost className="h-1 flex-1 rounded-2 max-md:hidden" />
          <TextLine className="text-caption max-md:hidden" width="w-14" />
        </span>
      ))}
    </LaneGhost>
  );
}
