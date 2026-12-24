import type { Premiere } from '@tvseri.es/schemas';
import Image from 'next/image';

import TicketStub from '@/components/ticket/TicketStub';
import { calendarGlyph, tagGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import TileLink from '@/components/ui/tile/TileLink';
import TitleArt, {
  TitleArtFoot,
  TitleArtShade,
} from '@/components/ui/title/TitleArt';
import { titleArt } from '@/components/ui/title/titleArtSpec';
import cn from '@/lib/cn';
import type { TileWordmark } from '@/lib/discover/hubTileModel';
import { firstGenre } from '@/lib/home/genres';
import {
  premiereWords,
  ticketDate,
  ticketLabel,
} from '@/lib/home/premiereFormat';
import showPath from '@/lib/routing/showPath';
import LeadService from './LeadService';
import {
  TICKET,
  TICKET_ART,
  TICKET_FACT,
  TICKET_FACTS,
  TICKET_FOOT,
  TICKET_PICTURE,
  TICKET_TEXT,
  TICKET_WORDS,
} from './layout';

const LEAD_ART = { size: 'ticket', variant: 'tile' } as const;

const FRAME = cn(TICKET, '@container w-(--row-lead)');
const PICTURE = cn(titleArt(LEAD_ART).backdrop, TICKET_PICTURE);
const FOOT = cn(TICKET_FOOT, '[--stub:78px]');
const TEXT = cn(TICKET_TEXT, 'pr-3 pl-4 md:pr-0');

/** 16:9 above the foot, or narrower on a phone, as high as the posters (`--row-lead`) */
const PICTURE_SIZES =
  '(min-width: 1024px) 491px, (min-width: 768px) 470px, 448px';

/** The nearest big premiere, wide on its backdrop: its words are whole, with its genre and service */
export default function LeadTicket({
  premiere,
  wordmark,
}: Readonly<{ premiere: Premiere; wordmark: TileWordmark | null }>) {
  const { date, daysAway, series } = premiere;
  const label = ticketLabel(premiere);
  const href = showPath(series.id, series.slug);
  const genre = firstGenre(series);
  return (
    <TileLink
      aria-label={label}
      className={FRAME}
      data-own-width=""
      href={href}
    >
      <span className={TICKET_ART}>
        {series.backdropImage ? (
          <Image
            alt=""
            className={PICTURE}
            fill
            sizes={PICTURE_SIZES}
            src={series.backdropImage}
          />
        ) : null}
        <TitleArtShade {...LEAD_ART} />
        <TitleArtFoot {...LEAD_ART}>
          <TitleArt
            {...LEAD_ART}
            src={series.titleTreatmentImage}
            title={series.title}
          />
        </TitleArtFoot>
      </span>
      <span className={FOOT}>
        <TicketStub daysToGo={daysAway} kind="premiere" look="upright" />
        <span className={TEXT}>
          <span className={TICKET_WORDS}>{premiereWords(premiere)}</span>
          <MetaRow className={TICKET_FACTS} fit="drop">
            <MetaItem
              className={TICKET_FACT}
              icon={calendarGlyph}
              iconSize={12}
            >
              {ticketDate(date)}
            </MetaItem>
            <MetaItem className={TICKET_FACT} icon={tagGlyph} iconSize={12}>
              {genre}
            </MetaItem>
          </MetaRow>
        </span>
        <LeadService name={series.network?.name} wordmark={wordmark} />
      </span>
    </TileLink>
  );
}
