import type { Premiere } from '@tvseri.es/schemas';
import Image from 'next/image';
import WatchlistToggle from '@/components/marking/WatchlistToggle';
import { calendarGlyph, seasonGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import TileLink from '@/components/ui/tile/TileLink';
import { TILE_HOVER_WIDE } from '@/components/ui/tile/tileHover';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import type { ControlStatesRead } from '@/lib/marking/controlState';
import showPath from '@/lib/routing/showPath';
import {
  kindLabel,
  kindTone,
  releaseLabel,
  ticketDate,
  ticketLabel,
} from './format';
import TicketStub from './TicketStub';

/** The ticket's frame: the stub column (76 on a phone, so TONIGHT has air each side; 78 from md) beside the body; shared with the placeholder */
export const TICKET_FRAME =
  'grid w-full grid-cols-[76px_minmax(0,1fr)] overflow-hidden rounded-12 md:grid-cols-[78px_minmax(0,1fr)]';

/**
 * A ticket's width in the row (328, 460 from md). On a phone narrower than
 * the gutter, the ticket, the 12px gap and a 12px peek (384 with the 32px
 * gutter) the ticket gives way so the next one still peeks 12px past the
 * gap; its date and cadence still fit
 */
export const TICKET_WIDTH =
  'w-[min(328px,calc(100vw_-_var(--page-gutter)_-_24px))] shrink-0 md:w-[460px]';

/**
 * The backdrop above the ticket's lines: the Tile variant's picture
 * (`TitleArt`). Its own stacking layer, so the logo stays under the
 * ticket's link and a press on it opens the show.
 */
export const TICKET_ART =
  'relative isolate aspect-video overflow-hidden bg-white/4';

/**
 * The logo's foot: the Tile variant's, but 64px from the art's right edge
 * (an override, kept from before; no reason is recorded, the audit board
 * keeps it): a written title wraps short of the art's right edge.
 */
export const TICKET_LOGO_INSET = 'right-16 md:right-16';

/**
 * Under the backdrop: what happens and when, then the Watchlist pill; on a
 * phone the pill takes its own line under the facts (beside them the 260px
 * body would leave the facts about 110px)
 */
export const TICKET_BODY =
  'flex flex-col items-start gap-3 p-3 md:flex-row md:items-center md:p-4';
export const TICKET_LINES = 'flex w-full min-w-0 flex-1 flex-col gap-2';

/** The Watchlist pill sits above the ticket's link, so it doesn't open the show */
const TICKET_ACTION = 'relative z-3';

/**
 * The ticket, the shared picture rim over everything in it (`image-rim`,
 * lifted over the scrim and the stub) and the one tile hover (`tileHover`:
 * a 3% grow, no tint or ring)
 */
const TICKET = `group/ticket image-rim relative ${TICKET_FRAME} bg-white/5 after:z-4 ${TILE_HOVER_WIDE}`;

const { backdrop: TILE_BACKDROP } = titleArt({ variant: 'tile' });

const BACKDROP_SIZES = '(min-width: 768px) 382px, 252px';

/**
 * One Premieres ticket (the profile's Coming up ticket):
 * the countdown stub, a dashed tear, the backdrop with the logo bottom left
 * (the Tile variant, `TitleArt`), then what happens, the date and
 * the release, and the Watchlist pill. The whole ticket opens the show.
 */
export default function PremiereTicket({
  premiere,
  states,
}: Readonly<{ premiere: Premiere; states?: ControlStatesRead }>) {
  const { series } = premiere;
  const tone = kindTone(premiere.kind);
  const kindClass = cn(
    'truncate text-caption font-medium',
    tone === 'cyan' ? 'text-cyan' : 'text-pink',
  );
  const label = ticketLabel(premiere);
  const href = showPath(series.id, series.slug);
  return (
    <article className={TICKET} data-hairline>
      <TileLink
        aria-label={label}
        className="absolute inset-0 z-2 rounded-[inherit] focus-visible:outline-offset-4"
        href={href}
      />
      <TicketStub daysAway={premiere.daysAway} tone={tone} />
      <div className="flex min-w-0 flex-col">
        <div className={TICKET_ART}>
          {series.backdropImage ? (
            <Image
              alt=""
              className={TILE_BACKDROP}
              fill
              sizes={BACKDROP_SIZES}
              src={series.backdropImage}
            />
          ) : null}
          <TitleArtShade variant="tile" />
          <TitleArtFoot inset={TICKET_LOGO_INSET} variant="tile">
            <TitleArt
              src={series.titleTreatmentImage}
              title={series.title}
              variant="tile"
            />
          </TitleArtFoot>
        </div>
        <div className={TICKET_BODY}>
          <div className={TICKET_LINES}>
            <span className={kindClass}>
              {kindLabel(premiere.kind, premiere.seasonNumber)}
            </span>
            <MetaRow>
              <MetaItem icon={calendarGlyph} shrink>
                {ticketDate(premiere.date)}
              </MetaItem>
              <MetaItem icon={seasonGlyph} shrink>
                {releaseLabel(premiere.release)}
              </MetaItem>
            </MetaRow>
          </div>
          <WatchlistToggle
            className={TICKET_ACTION}
            id={series.id}
            states={states}
            title={series.title}
          />
        </div>
      </div>
    </article>
  );
}
