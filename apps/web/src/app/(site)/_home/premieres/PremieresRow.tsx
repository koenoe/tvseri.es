import type { Premiere } from '@tvseri.es/schemas';
import { useId } from 'react';

import { calendarGlyph } from '@/components/ui/icon/glyphs';
import Row from '@/components/ui/row/Row';
import RowSkeleton from '@/components/ui/row/RowSkeleton';
import type { TileWordmark } from '@/lib/discover/hubTileModel';
import { HOME_SUBTITLE, HOME_TITLE } from '@/lib/home/homeCopy';
import { copyId, type RowCopy } from '../SharedRow';
import LeadTicket from './LeadTicket';
import PremiereTicket from './PremiereTicket';

const ID = 'premieres';

/** The row and its placeholder, alike */
const ROW = {
  look: 'home',
  name: ID,
  subtitle: HOME_SUBTITLE.premieres,
  subtitleGlyph: calendarGlyph,
  tiles: 'ticket',
  title: HOME_TITLE.premieres,
} as const;

/** The lead first (`premiereDays.ts`), then by day; without one, all small */
export default function PremieresRow({
  copy = 'shared',
  premieres,
  wordmark,
}: Readonly<{
  /** which copy of Home's shared row (`copyId`); one copy elsewhere */
  copy?: RowCopy;
  premieres: ReadonlyArray<Premiere>;
  /** the lead's service's (`leadWordmark`) */
  wordmark: TileWordmark | null;
}>) {
  const id = copyId(ID, copy);
  return (
    <Row {...ROW} id={id}>
      {premieres.map((premiere) =>
        premiere.lead ? (
          <LeadTicket
            key={premiere.series.id}
            premiere={premiere}
            wordmark={wordmark}
          />
        ) : (
          <PremiereTicket key={premiere.series.id} premiere={premiere} />
        ),
      )}
    </Row>
  );
}

export function PremieresSkeleton() {
  // Home holds both copies of a shared row while they load: one id each
  const id = useId();
  return <RowSkeleton {...ROW} id={id} />;
}
