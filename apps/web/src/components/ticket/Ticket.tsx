import type { ComingUpItem } from '@tvseri.es/schemas';
import CodeBadge from '@/components/ui/button/CodeBadge';
import {
  bingeGlyph,
  bookmarkGlyph,
  calendarGlyph,
} from '@/components/ui/icon/glyphs';
import LanePoster from '@/components/ui/lane/LanePoster';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import ServiceIcon, {
  type ServiceIconLayout,
} from '@/components/ui/service/ServiceIcon';
import TileLink from '@/components/ui/tile/TileLink';
import cn from '@/lib/cn';
import { formatAirWeekdayDate } from '@/lib/format/airDate';
import showPath from '@/lib/routing/showPath';
import { countdown, type TicketText } from './ticketText';

/** The ticket's grid, its stub and its body (the ghost ticket takes the same) */
export const TICKET_GRID =
  'relative grid min-h-[84px] grid-cols-[78px_minmax(0,1fr)] rounded-12 bg-white/5';
export const TICKET_STUB =
  'flex flex-col items-center justify-center gap-1 rounded-l-12';
export const TICKET_BODY =
  'relative flex min-w-0 items-start gap-3.5 px-4 py-3.5';
/** The date line's watchlist tag follows the text column's width */
export const TICKET_TEXT = 'flex min-w-0 flex-1 flex-col gap-2 @container';

/**
 * The date's line. "Watchlist" sits at its end, right-aligned under the
 * service logo (both 16px in from the edge), so every ticket keeps one
 * height. Where the line is too narrow for the word (a phone's ticket) the
 * bookmark stands alone, 8px from the date (a 360px phone's profile lane
 * has 116px: date 91 + 8 + 13); the words stay for screen readers. It never
 * takes a line of its own; at the very worst the date truncates.
 */
export const ticketDateLine = (tagged: boolean) =>
  cn('mt-0.5', tagged && 'justify-between gap-3 @max-[180px]:gap-2');

/** Below this the word goes and the glyph stays (date + gap + tag need 178px) */
const TAG_WORD_FITS = '@max-[180px]:sr-only';

/**
 * The date line's tag: "Waiting" (waiting for the full season) wins over
 * "Watchlist"; screen readers hear "Waiting for the full season" / "On your
 * watchlist"
 */
function TicketTag({ item }: Readonly<{ item: ComingUpItem }>) {
  if (item.waiting) {
    return (
      <MetaItem icon={bingeGlyph}>
        <span className={TAG_WORD_FITS}>Waiting</span>
        <span className="sr-only"> for the full season</span>
      </MetaItem>
    );
  }
  return item.onWatchlist ? (
    <MetaItem icon={bookmarkGlyph}>
      <span className="sr-only">On your </span>
      <span className={TAG_WORD_FITS}>Watchlist</span>
    </MetaItem>
  ) : null;
}

/**
 * The punched notches either side of the tear and the hover. The notches
 * are the ground showing through: the profile's deep ground, or where the
 * ticket sits on another one, its `--ticket-ground` (Home's)
 */
const TICKET_LOOK =
  'transition-colors hover:bg-white/8 before:absolute before:-top-[7px] before:left-[71px] before:size-3.5 before:rounded-full before:bg-[var(--ticket-ground,var(--color-ground-deep))] after:absolute after:-bottom-[7px] after:left-[71px] after:size-3.5 after:rounded-full after:bg-[var(--ticket-ground,var(--color-ground-deep))]';

const TICKET_CLASS = cn(TICKET_GRID, TICKET_LOOK);

const PROVIDER: ServiceIconLayout = {
  className: 'absolute top-3 right-4 size-5 rounded-6 max-md:hidden',
  size: 20,
};

const STUB = {
  episode: '',
  finale: 'bg-[rgb(0_255_255/0.05)] [&_.sn]:text-cyan',
  premiere: 'bg-[rgb(255_0_128/0.07)] [&_.sn]:text-pink',
} as const;

/**
 * One ticket: the countdown stub behind a dashed tear with two punched
 * notches, then poster, title, what airs, the date, and where. On a phone
 * the service's logo drops: beside it the title would be cut to a few
 * letters, and on the date line it would cut the date.
 */
export default function Ticket({
  item,
  now,
  text,
}: Readonly<{ item: ComingUpItem; now: number; text: TicketText }>) {
  const { n, unit } = countdown(item.daysToGo);
  const href = showPath(item.seriesId, item.slug);
  const stub = cn(
    TICKET_STUB,
    'border-r-2 border-dashed border-white/14',
    STUB[text.kind],
  );
  const labelClass = cn(
    'truncate text-caption font-medium',
    text.kind === 'finale' ? 'text-cyan' : 'text-pink-light',
  );
  const dateLine = ticketDateLine(
    item.onWatchlist || item.waiting !== undefined,
  );
  return (
    <TileLink className={TICKET_CLASS} href={href}>
      <span className={stub}>
        {n ? (
          <span className="sn text-title-3 tabular-nums text-white">{n}</span>
        ) : null}
        <span className="text-overline uppercase text-white/60">{unit}</span>
      </span>
      <span className={TICKET_BODY}>
        {/* as tall as the ticket's three lines: big enough to read on Home's rail */}
        <LanePoster src={item.posterImage} width={56} />
        <span className={TICKET_TEXT}>
          <span
            className="min-w-0 truncate pr-8 text-body-sm font-semibold max-md:pr-0"
            title={item.title}
          >
            {item.title}
          </span>
          {/* one line: the note drops whole first, then the label */}
          <MetaRow className="gap-2" fit="drop">
            {text.badge ? <CodeBadge code={text.badge} size="lane" /> : null}
            {text.label ? (
              <span className={labelClass}>{text.label}</span>
            ) : null}
            {text.note ? (
              <span className="truncate text-caption text-white/60">
                {text.note}
              </span>
            ) : null}
          </MetaRow>
          <MetaRow className={dateLine}>
            <MetaItem icon={calendarGlyph} shrink>
              {formatAirWeekdayDate(item.date, now)}
            </MetaItem>
            <TicketTag item={item} />
          </MetaRow>
        </span>
        {item.provider ? (
          <ServiceIcon
            alt={item.provider.name}
            layout={PROVIDER}
            logo={item.provider.logoImage}
            title={item.provider.name}
          />
        ) : null}
      </span>
    </TileLink>
  );
}
