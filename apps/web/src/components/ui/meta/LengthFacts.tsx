import { formatRuntime, plural } from '@tvseri.es/utils';

import {
  calendarGlyph,
  clockGlyph,
  seasonGlyph,
} from '@/components/ui/icon/glyphs';
import cn from '@/lib/cn';

import MetaItem from './MetaItem';
import MetaRow from './MetaRow';

/** What the line needs; an unknown fact (0 episodes, no year or length) is left out */
export type ShowLength = Readonly<{
  episodes: number;
  year: number | null;
  /** total minutes; null when TMDB has no runtime */
  minutes: number | null;
}>;

/**
 * The caption under a show's backdrop tile: episodes, first year and the
 * total length, the length brightest (Discover's Finish it this weekend,
 * Home's More {genre}). One line; a fact that doesn't fit drops whole.
 */
export default function LengthFacts({
  className,
  show,
}: Readonly<{ className?: string; show: ShowLength }>) {
  const classes = cn('gap-3 text-caption', className);
  const episodes = show.episodes > 0 ? plural(show.episodes, 'episode') : '';
  return (
    <MetaRow className={classes} fit="drop">
      <MetaItem icon={seasonGlyph} iconSize={12}>
        {episodes}
      </MetaItem>
      <MetaItem icon={calendarGlyph} iconSize={12}>
        {show.year ?? ''}
      </MetaItem>
      <MetaItem icon={clockGlyph} iconSize={12} tone="highlight">
        {formatRuntime(show.minutes)}
      </MetaItem>
    </MetaRow>
  );
}
