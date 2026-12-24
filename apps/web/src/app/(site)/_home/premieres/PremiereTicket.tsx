import type { Premiere } from '@tvseri.es/schemas';
import Image from 'next/image';

import TicketStub from '@/components/ticket/TicketStub';
import { calendarGlyph } from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';
import { ROW_IMAGE_SIZES } from '@/components/ui/row/rowLayout';
import TileLink from '@/components/ui/tile/TileLink';
import cn from '@/lib/cn';
import {
  premiereWords,
  ticketDate,
  ticketLabel,
} from '@/lib/home/premiereFormat';
import showPath from '@/lib/routing/showPath';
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

const FRAME = cn(TICKET, 'w-full');
const PICTURE = cn('object-cover', TICKET_PICTURE);
const FOOT = cn(TICKET_FOOT, '[--stub:60px]');
const TEXT = cn(TICKET_TEXT, 'pr-1.5 pl-2.75');

/** A premiere on its poster, which says the title: under it only when and which season */
export default function PremiereTicket({
  premiere,
}: Readonly<{ premiere: Premiere }>) {
  const { date, daysAway, series } = premiere;
  const label = ticketLabel(premiere);
  const href = showPath(series.id, series.slug);
  return (
    <TileLink aria-label={label} className={FRAME} href={href}>
      <span className={TICKET_ART}>
        <Image
          alt=""
          className={PICTURE}
          fill
          sizes={ROW_IMAGE_SIZES.ticket}
          src={series.posterImage}
        />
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
          </MetaRow>
        </span>
      </span>
    </TileLink>
  );
}
