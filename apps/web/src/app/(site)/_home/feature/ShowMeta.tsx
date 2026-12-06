import type { TvSeries } from '@tvseri.es/schemas';

import {
  calendarGlyph,
  seasonGlyph,
  tagGlyph,
} from '@/components/ui/icon/glyphs';
import MetaItem from '@/components/ui/meta/MetaItem';
import MetaRow from '@/components/ui/meta/MetaRow';

import { firstGenre } from '@/lib/home/genres';
import { showSeasons, showYears } from '@/lib/home/showFacts';

/**
 * The years are the shared format (`formatSeriesYears`): "2014–" while it runs,
 * as the picker, the spotlight and the show page write them.
 */
export default function ShowMeta({
  className,
  fit,
  series,
}: Readonly<{
  className?: string;
  /** `drop` where the line can be narrower than its facts (`MetaRow`) */
  fit?: 'drop';
  series: Pick<
    TvSeries,
    | 'firstAirDate'
    | 'genres'
    | 'lastAirDate'
    | 'numberOfSeasons'
    | 'releaseYear'
    | 'status'
  >;
}>) {
  const year = showYears(series);
  const seasons = showSeasons(series);
  return (
    <MetaRow className={className} fit={fit}>
      <MetaItem icon={calendarGlyph}>{year}</MetaItem>
      <MetaItem icon={seasonGlyph}>{seasons}</MetaItem>
      <MetaItem icon={tagGlyph} shrink>
        {firstGenre(series)}
      </MetaItem>
    </MetaRow>
  );
}
